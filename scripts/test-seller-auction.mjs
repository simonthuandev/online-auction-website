import http from 'node:http';
import assert from 'node:assert';

// Polyfill minimal browser globals for testing
globalThis.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {},
};

async function testSellerAuctionModule() {
  console.log('====================================================');
  console.log('🧪 RUNNING SELLER CREATE AUCTION TEST SUITE [WEB-AUC-03]');
  console.log('====================================================\n');

  const {
    validateAuctionPrices,
    validateAuctionTime,
    formatDatetimeLocal,
    shouldPollAuctionStatus,
    parseSellerAuctionFilters,
    buildSellerAuctionFilterParams,
    resolveLeadingBidderId,
    SELLER_AUCTION_STATUSES,
  } = await import('../src/features/auctions/utils/auctionHelpers.ts');

  const { generateIdempotencyKey } = await import('../src/lib/idempotency.ts');

  // ----------------------------------------------------
  // Test 1: Price Validation (startingPrice > 0, bidIncrement > 0)
  // ----------------------------------------------------
  console.log('👉 [1/9] Testing Auction Price Validation (VND BigInt)...');

  // Valid prices
  const validPrices = validateAuctionPrices('1000000', '50000');
  assert.strictEqual(validPrices.isValid, true);

  // Negative starting price
  const negativeStart = validateAuctionPrices('-500', '50000');
  assert.strictEqual(negativeStart.isValid, false);

  // Zero starting price (must be strictly > 0)
  const zeroStart = validateAuctionPrices('0', '50000');
  assert.strictEqual(zeroStart.isValid, false);

  // Zero bid increment
  const zeroIncrement = validateAuctionPrices('1000000', '0');
  assert.strictEqual(zeroIncrement.isValid, false);

  // Floating point or invalid string
  const floatPrice = validateAuctionPrices('1000.5', '50000');
  assert.strictEqual(floatPrice.isValid, false);
  console.log('  ✅ Auction price validation passed!\n');

  // ----------------------------------------------------
  // Test 2: Time Validation (startTime >= now, endTime > startTime)
  // ----------------------------------------------------
  console.log('👉 [2/9] Testing Auction Time Validation (ISO UTC & Schedule)...');

  const nowMs = Date.now();
  const futureStart = new Date(nowMs + 60 * 1000); // +1 min
  const futureEnd = new Date(nowMs + 3600 * 1000); // +1 hour

  // Valid schedule
  const validTimes = validateAuctionTime(futureStart, futureEnd, nowMs);
  assert.strictEqual(validTimes.isValid, true);

  // Start time in past (older than 30s tolerance)
  const pastStart = new Date(nowMs - 120 * 1000);
  const invalidPastStart = validateAuctionTime(pastStart, futureEnd, nowMs);
  assert.strictEqual(invalidPastStart.isValid, false);
  assert(invalidPastStart.error?.includes('thời điểm hiện tại'));

  // End time before start time
  const invalidOrderTimes = validateAuctionTime(futureEnd, futureStart, nowMs);
  assert.strictEqual(invalidOrderTimes.isValid, false);
  assert(invalidOrderTimes.error?.includes('sau thời gian bắt đầu'));

  // Equal start and end time
  const equalTimes = validateAuctionTime(futureStart, futureStart, nowMs);
  assert.strictEqual(equalTimes.isValid, false);
  console.log('  ✅ Auction time validation passed!\n');

  // ----------------------------------------------------
  // Test 3: Datetime Local Formatter (YYYY-MM-DDTHH:mm)
  // ----------------------------------------------------
  console.log('👉 [3/9] Testing Datetime-local Formatter...');
  const testDate = new Date('2026-11-27T15:30:00');
  const formatted = formatDatetimeLocal(testDate);
  assert(/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$/.test(formatted));
  console.log('  ✅ Datetime-local formatting passed!\n');

  // ----------------------------------------------------
  // Test 4: Polling Status Predicate (INITIALIZING -> 2s, others -> stop)
  // ----------------------------------------------------
  console.log('👉 [4/9] Testing 2s Polling Predicate for INITIALIZING...');
  assert.strictEqual(shouldPollAuctionStatus('INITIALIZING'), true);
  assert.strictEqual(shouldPollAuctionStatus('PENDING'), false);
  assert.strictEqual(shouldPollAuctionStatus('ACTIVE'), false);
  assert.strictEqual(shouldPollAuctionStatus('CANCELLED'), false);
  assert.strictEqual(shouldPollAuctionStatus('ENDED'), false);
  assert.strictEqual(shouldPollAuctionStatus(undefined), false);
  console.log('  ✅ Polling predicate passed!\n');

  // ----------------------------------------------------
  // Test 5: Idempotency Key Anti Double-Click Properties
  // ----------------------------------------------------
  console.log('👉 [5/9] Testing Idempotency Key Generation...');
  const key1 = generateIdempotencyKey();
  const key2 = generateIdempotencyKey();
  assert(typeof key1 === 'string' && key1.length >= 8 && key1.length <= 128);
  assert.notStrictEqual(key1, key2);
  console.log('  ✅ Idempotency Key passed!\n');

  // ----------------------------------------------------
  // Test 6: API Client createAuction (202 Accepted) & Polling Flow
  // ----------------------------------------------------
  console.log('👉 [6/9] Testing createAuction (202 Accepted) & Initializing Lifecycle...');

  let receivedHeaders = {};
  let receivedBody = {};
  let getAuctionCallCount = 0;

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    res.setHeader('Content-Type', 'application/json');

    // POST /api/auctions
    if (url.pathname === '/api/auctions' && req.method === 'POST') {
      receivedHeaders = req.headers;
      let bodyData = '';
      req.on('data', (chunk) => {
        bodyData += chunk;
      });
      req.on('end', () => {
        receivedBody = JSON.parse(bodyData);
        res.writeHead(202);
        res.end(
          JSON.stringify({
            id: 'auc-init-999',
            productId: receivedBody.productId,
            sellerId: 'user-seller-1',
            productTitle: 'MacBook Pro M3 Max',
            productThumbnail: null,
            startingPrice: receivedBody.startingPrice,
            currentPrice: receivedBody.startingPrice,
            bidIncrement: receivedBody.bidIncrement,
            currency: 'VND',
            startTime: receivedBody.startTime,
            endTime: receivedBody.endTime,
            status: 'INITIALIZING', // 202 Accepted Initializing
            version: 1,
            winnerId: null,
            finalPrice: null,
          })
        );
      });
      return;
    }

    // GET /api/auctions/{id}
    if (url.pathname === '/api/auctions/auc-init-999' && req.method === 'GET') {
      getAuctionCallCount++;
      // Lifecycle simulation:
      // Call 1: INITIALIZING
      // Call 2: PENDING (worker finished product reservation)
      const currentStatus = getAuctionCallCount === 1 ? 'INITIALIZING' : 'PENDING';
      res.writeHead(200);
      res.end(
        JSON.stringify({
          id: 'auc-init-999',
          productId: 'prod-uuid-123',
          sellerId: 'user-seller-1',
          productTitle: 'MacBook Pro M3 Max',
          productThumbnail: null,
          startingPrice: '20000000',
          currentPrice: '20000000',
          bidIncrement: '500000',
          currency: 'VND',
          startTime: new Date(Date.now() + 60000).toISOString(),
          endTime: new Date(Date.now() + 3600000).toISOString(),
          status: currentStatus,
          version: getAuctionCallCount === 1 ? 1 : 2,
          winnerId: null,
          finalPrice: null,
        })
      );
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found' }));
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const testBaseUrl = `http://127.0.0.1:${address.port}`;

  const { apiClient } = await import('../src/api/client.ts');
  apiClient.defaults.baseURL = testBaseUrl;

  const { auctionApi } = await import('../src/api/auction.api.ts');

  try {
    const testIdempotencyKey = 'uuid-v4-create-auction-key-1234';
    const inputPayload = {
      productId: 'prod-uuid-123',
      startingPrice: '20000000',
      bidIncrement: '500000',
      startTime: new Date(Date.now() + 60000).toISOString(),
      endTime: new Date(Date.now() + 3600000).toISOString(),
    };

    // 6.1 Create Auction returns 202 INITIALIZING
    const created = await auctionApi.createAuction(inputPayload, testIdempotencyKey);
    assert.strictEqual(created.id, 'auc-init-999');
    assert.strictEqual(created.status, 'INITIALIZING');
    assert.strictEqual(
      receivedHeaders['idempotency-key'],
      testIdempotencyKey,
      'Idempotency-Key header must be sent with POST /api/auctions'
    );
    assert.strictEqual(receivedBody.productId, 'prod-uuid-123');

    // 6.2 Polling flow: First poll returns INITIALIZING
    const poll1 = await auctionApi.getAuction('auc-init-999');
    assert.strictEqual(poll1.status, 'INITIALIZING');
    assert.strictEqual(shouldPollAuctionStatus(poll1.status), true);

    // 6.3 Second poll returns transition to PENDING (polling stops)
    const poll2 = await auctionApi.getAuction('auc-init-999');
    assert.strictEqual(poll2.status, 'PENDING');
    assert.strictEqual(shouldPollAuctionStatus(poll2.status), false);

    console.log('  ✅ createAuction & INITIALIZING -> PENDING lifecycle verified!\n');
  } finally {
    server.close();
  }

  // ----------------------------------------------------
  // Test 7: Seller Auction Filter Parsing (Includes INITIALIZING & CANCELLED)
  // ----------------------------------------------------
  console.log('👉 [7/9] Testing Seller Auction URL Filter Parsing (INITIALIZING & CANCELLED)...');
  assert.deepStrictEqual(
    [...SELLER_AUCTION_STATUSES],
    ['INITIALIZING', 'PENDING', 'ACTIVE', 'ENDED', 'CANCELLED']
  );

  const initFilters = parseSellerAuctionFilters(
    new URLSearchParams('page=3&pageSize=20&status=INITIALIZING&search=  MacBook ')
  );
  assert.strictEqual(initFilters.page, 3);
  assert.strictEqual(initFilters.pageSize, 20);
  assert.strictEqual(initFilters.status, 'INITIALIZING');
  assert.strictEqual(initFilters.search, 'MacBook');

  const cancelledFilters = parseSellerAuctionFilters(
    new URLSearchParams('status=cancelled')
  );
  assert.strictEqual(cancelledFilters.status, 'CANCELLED');

  const invalidSellerAuctionFilters = parseSellerAuctionFilters(
    new URLSearchParams('page=0&pageSize=500&status=BOGUS')
  );
  assert.strictEqual(invalidSellerAuctionFilters.page, 1);
  assert.strictEqual(invalidSellerAuctionFilters.pageSize, 12);
  assert.strictEqual(invalidSellerAuctionFilters.status, undefined);

  const builtParams = buildSellerAuctionFilterParams({
    page: 2,
    pageSize: 12,
    status: 'CANCELLED',
    search: 'MacBook',
  });
  assert.strictEqual(builtParams.get('page'), '2');
  assert.strictEqual(builtParams.get('status'), 'CANCELLED');
  assert.strictEqual(builtParams.get('search'), 'MacBook');
  console.log('  ✅ Seller auction filter parsing passed!\n');

  // ----------------------------------------------------
  // Test 8: Auction.leadingBidderId Priority Resolution
  // ----------------------------------------------------
  console.log('👉 [8/9] Testing resolveLeadingBidderId Priority (socket > REST leadingBidderId > bids[0])...');
  assert.strictEqual(
    resolveLeadingBidderId({
      socketLatestBidderId: 'user-socket',
      auctionLeadingBidderId: 'user-rest',
      latestBidBidderId: 'user-bid',
    }),
    'user-socket'
  );
  assert.strictEqual(
    resolveLeadingBidderId({
      socketLatestBidderId: null,
      auctionLeadingBidderId: 'user-rest',
      latestBidBidderId: 'user-bid',
    }),
    'user-rest'
  );
  assert.strictEqual(
    resolveLeadingBidderId({
      socketLatestBidderId: null,
      auctionLeadingBidderId: null,
      latestBidBidderId: 'user-bid',
    }),
    'user-bid'
  );
  assert.strictEqual(
    resolveLeadingBidderId({
      socketLatestBidderId: null,
      auctionLeadingBidderId: null,
      latestBidBidderId: null,
    }),
    null
  );
  console.log('  ✅ Leading bidder priority resolution passed!\n');

  // ----------------------------------------------------
  // Test 9: [P2-05] auctionApi.getSellerAuctions (GET /api/seller/auctions)
  // ----------------------------------------------------
  console.log('👉 [9/9] Testing [P2-05] auctionApi.getSellerAuctions (INITIALIZING, CANCELLED, leadingBidderId)...');
  let capturedSellerAuctionsUrl = '';

  const sellerAuctionsServer = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url?.startsWith('/api/seller/auctions') && req.method === 'GET') {
      capturedSellerAuctionsUrl = req.url;
      res.writeHead(200);
      res.end(
        JSON.stringify({
          items: [
            {
              id: 'auc-init-1',
              productId: 'prod-1',
              sellerId: 'seller-1',
              productTitle: 'Đang khởi tạo',
              productThumbnail: null,
              startingPrice: '1000000',
              currentPrice: '1000000',
              bidIncrement: '50000',
              currency: 'VND',
              startTime: new Date(Date.now() + 60000).toISOString(),
              endTime: new Date(Date.now() + 3600000).toISOString(),
              status: 'INITIALIZING',
              version: 1,
              leadingBidderId: null,
              winnerId: null,
              finalPrice: null,
            },
            {
              id: 'auc-active-1',
              productId: 'prod-2',
              sellerId: 'seller-1',
              productTitle: 'Đang diễn ra',
              productThumbnail: null,
              startingPrice: '5000000',
              currentPrice: '6500000',
              bidIncrement: '500000',
              currency: 'VND',
              startTime: new Date(Date.now() - 60000).toISOString(),
              endTime: new Date(Date.now() + 3600000).toISOString(),
              status: 'ACTIVE',
              version: 4,
              leadingBidderId: 'user-bidder-lead-1',
              winnerId: null,
              finalPrice: null,
            },
            {
              id: 'auc-cancel-1',
              productId: 'prod-3',
              sellerId: 'seller-1',
              productTitle: 'Đã hủy',
              productThumbnail: null,
              startingPrice: '2000000',
              currentPrice: '2000000',
              bidIncrement: '100000',
              currency: 'VND',
              startTime: new Date(Date.now() + 60000).toISOString(),
              endTime: new Date(Date.now() + 3600000).toISOString(),
              status: 'CANCELLED',
              version: 2,
              leadingBidderId: null,
              winnerId: null,
              finalPrice: null,
            },
          ],
          page: 1,
          pageSize: 12,
          total: 3,
        })
      );
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found' }));
  });

  await new Promise((resolve) => sellerAuctionsServer.listen(0, '127.0.0.1', resolve));

  try {
    const addr = sellerAuctionsServer.address();
    apiClient.defaults.baseURL = `http://127.0.0.1:${addr.port}`;

    const sellerAuctionPage = await auctionApi.getSellerAuctions({
      page: 1,
      pageSize: 12,
      status: 'INITIALIZING',
      search: 'MacBook',
    });

    assert.strictEqual(sellerAuctionPage.total, 3);
    assert.strictEqual(sellerAuctionPage.items.length, 3);
    assert.strictEqual(sellerAuctionPage.items[0].status, 'INITIALIZING');
    assert.strictEqual(sellerAuctionPage.items[1].leadingBidderId, 'user-bidder-lead-1');
    assert.strictEqual(sellerAuctionPage.items[2].status, 'CANCELLED');
    assert.ok(capturedSellerAuctionsUrl.startsWith('/api/seller/auctions?'));
    assert.ok(capturedSellerAuctionsUrl.includes('status=INITIALIZING'));
    assert.ok(capturedSellerAuctionsUrl.includes('search=MacBook'));
    console.log('  ✅ auctionApi.getSellerAuctions & leadingBidderId verified!\n');
  } finally {
    sellerAuctionsServer.close();
  }

  console.log('====================================================');
  console.log('🎉 ALL SELLER AUCTION TESTS PASSED! [WEB-AUC-03]');
  console.log('====================================================\n');
}

testSellerAuctionModule().catch((err) => {
  console.error('\n❌ SELLER AUCTION MODULE TEST SUITE FAILED:', err);
  process.exit(1);
});
