import http from 'node:http';
import assert from 'node:assert';

// Polyfill minimal browser globals for testing
globalThis.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {},
};

async function testAuctionBidModule() {
  console.log('====================================================');
  console.log('🧪 RUNNING BID & REALTIME SOCKET TEST SUITE [WEB-AUC-02]');
  console.log('====================================================\n');

  const {
    calculateMinimumBid,
    calculateQuickSteps,
    parseAuctionBidUpdatedPayload,
    resolveAuctionHasBids,
  } = await import('../src/features/auctions/utils/auctionHelpers.ts');

  const { AUCTION_QUERY_KEYS } = await import(
    '../src/features/auctions/utils/auctionQueryKeys.ts'
  );

  const { generateIdempotencyKey } = await import('../src/lib/idempotency.ts');
  const { formatVnd, compareVnd, isValidVnd, addVnd } = await import(
    '../src/lib/money.ts'
  );

  // ----------------------------------------------------
  // Test 1: Minimum Bid Calculation (0 bids vs >=1 bids)
  // ----------------------------------------------------
  console.log('👉 [1/7] Testing Minimum Bid Calculation...');

  const startingPrice = '20000000'; // 20.000.000 ₫
  const currentPrice = '23500000'; // 23.500.000 ₫
  const bidIncrement = '500000'; // 500.000 ₫

  // Case A: No bids yet -> min = startingPrice
  const minNoBids = calculateMinimumBid(startingPrice, currentPrice, bidIncrement, false);
  assert.strictEqual(
    minNoBids,
    startingPrice,
    'When no bids exist, minimum bid must be exactly startingPrice'
  );

  // Case B: At least 1 bid -> min = currentPrice + bidIncrement (BigInt)
  const minWithBids = calculateMinimumBid(startingPrice, currentPrice, bidIncrement, true);
  assert.strictEqual(
    minWithBids,
    '24000000',
    'When bids exist, minimum bid must be currentPrice + bidIncrement (24.000.000 ₫)'
  );
  assert.strictEqual(
    compareVnd(minWithBids, currentPrice),
    1,
    'Minimum bid must be strictly greater than currentPrice'
  );
  console.log('  ✅ Minimum bid calculation passed!\n');

  // ----------------------------------------------------
  // Test 2: Quick Steps Calculation (+1, +2, +5 steps)
  // ----------------------------------------------------
  console.log('👉 [2/7] Testing Quick Steps Calculation (+1, +2, +5)...');

  // When bids exist
  const stepsWithBids = calculateQuickSteps(startingPrice, currentPrice, bidIncrement, true);
  assert.strictEqual(stepsWithBids.step1, '24000000'); // current + 1 step
  assert.strictEqual(stepsWithBids.step2, '24500000'); // current + 2 steps
  assert.strictEqual(stepsWithBids.step5, '26000000'); // current + 5 steps

  // When no bids exist
  const stepsNoBids = calculateQuickSteps(startingPrice, currentPrice, bidIncrement, false);
  assert.strictEqual(stepsNoBids.step1, startingPrice); // starting price
  assert.strictEqual(stepsNoBids.step2, addVnd(startingPrice, '500000')); // starting + 1 step
  assert.strictEqual(stepsNoBids.step5, addVnd(startingPrice, '2000000')); // starting + 4 steps
  console.log('  ✅ Quick steps calculation passed!\n');

  // ----------------------------------------------------
  // Test 3: Idempotency Key Generator & Constraints
  // ----------------------------------------------------
  console.log('👉 [3/7] Testing Idempotency Key Properties...');
  const key1 = generateIdempotencyKey();
  const key2 = generateIdempotencyKey();
  assert(typeof key1 === 'string', 'Key must be a string');
  assert(key1.length >= 8 && key1.length <= 128, 'Key length must be 8-128 chars');
  assert.notStrictEqual(key1, key2, 'Consecutive keys must be unique UUIDs');
  console.log('  ✅ Idempotency Key properties passed!\n');

  // ----------------------------------------------------
  // Test 4: UI Guard & Role Lock Rules
  // ----------------------------------------------------
  console.log('👉 [4/7] Testing UI Guard & Lock Constraints...');

  const auctionMock = {
    id: 'auc-001',
    sellerId: 'user-seller',
    status: 'ACTIVE',
    startingPrice: '1000000',
    currentPrice: '1000000',
    bidIncrement: '100000',
    endTime: new Date(Date.now() + 3600 * 1000).toISOString(),
  };

  // Helper simulating BidBox locks
  const checkCanBid = ({ user, auction, latestBidderId }) => {
    if (!user) return { canBid: false, reason: 'GUEST' };
    if (user.id === auction.sellerId) return { canBid: false, reason: 'SELLER_FORBIDDEN' };
    if (latestBidderId && user.id === latestBidderId) return { canBid: false, reason: 'ALREADY_LEADING' };
    if (auction.status !== 'ACTIVE') return { canBid: false, reason: 'NOT_ACTIVE' };
    return { canBid: true };
  };

  assert.strictEqual(
    checkCanBid({ user: null, auction: auctionMock, latestBidderId: 'other' }).reason,
    'GUEST'
  );
  assert.strictEqual(
    checkCanBid({
      user: { id: 'user-seller' },
      auction: auctionMock,
      latestBidderId: 'other',
    }).reason,
    'SELLER_FORBIDDEN'
  );
  assert.strictEqual(
    checkCanBid({
      user: { id: 'user-bidder-lead' },
      auction: auctionMock,
      latestBidderId: 'user-bidder-lead',
    }).reason,
    'ALREADY_LEADING'
  );
  assert.strictEqual(
    checkCanBid({
      user: { id: 'user-normal' },
      auction: { ...auctionMock, status: 'ENDED' },
      latestBidderId: 'other',
    }).reason,
    'NOT_ACTIVE'
  );
  assert.strictEqual(
    checkCanBid({
      user: { id: 'user-normal' },
      auction: auctionMock,
      latestBidderId: 'other',
    }).canBid,
    true
  );
  console.log('  ✅ UI guard and lock rules passed!\n');

  // ----------------------------------------------------
  // Test 5: Realtime Socket Version Filtering Logic
  // ----------------------------------------------------
  console.log('👉 [5/7] Testing Socket Version Filtering (payload.version > current.version)...');

  let currentVersion = 5;
  const processIncomingEvent = (payload) => {
    if (payload.version <= currentVersion) {
      return { accepted: false, reason: 'STALE_OR_OUT_OF_ORDER' };
    }
    currentVersion = payload.version;
    return { accepted: true, newVersion: currentVersion };
  };

  // Stale event arriving late
  const staleEvent = { version: 4, amount: '21000000' };
  assert.strictEqual(processIncomingEvent(staleEvent).accepted, false);
  assert.strictEqual(currentVersion, 5, 'Current version must not regress');

  // Same version duplicate packet
  const dupEvent = { version: 5, amount: '21000000' };
  assert.strictEqual(processIncomingEvent(dupEvent).accepted, false);

  // Newer version event
  const newEvent = { version: 6, amount: '22000000' };
  assert.strictEqual(processIncomingEvent(newEvent).accepted, true);
  assert.strictEqual(currentVersion, 6);
  console.log('  ✅ Socket version filtering passed!\n');

  // ----------------------------------------------------
  // Test 6: API Client placeBid with Mock HTTP Server
  // ----------------------------------------------------
  console.log('👉 [6/7] Testing placeBid API Client & Idempotency Header...');

  let receivedHeaders = {};
  let receivedBody = {};

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    res.setHeader('Content-Type', 'application/json');

    if (url.pathname === '/api/auctions/auc-test/bids' && req.method === 'POST') {
      receivedHeaders = req.headers;
      let bodyData = '';
      req.on('data', (chunk) => {
        bodyData += chunk;
      });
      req.on('end', () => {
        receivedBody = JSON.parse(bodyData);
        res.writeHead(201);
        res.end(
          JSON.stringify({
            id: 'bid-new-123',
            auctionId: 'auc-test',
            bidderId: 'user-bidder',
            amount: receivedBody.amount,
            createdAt: new Date().toISOString(),
          })
        );
      });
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
    const testKey = 'test-idempotency-key-uuid-1234';
    const bidResult = await auctionApi.placeBid('auc-test', '25000000', testKey);

    assert.strictEqual(bidResult.id, 'bid-new-123');
    assert.strictEqual(bidResult.amount, '25000000');
    assert.strictEqual(
      receivedHeaders['idempotency-key'],
      testKey,
      'Idempotency-Key header must be transmitted to server'
    );
    assert.strictEqual(receivedBody.amount, '25000000');
    console.log('  ✅ placeBid API with Idempotency-Key verified!\n');
  } finally {
    server.close();
  }

  // ----------------------------------------------------
  // Test 7: Parse auction:bid_updated Payload (newBidderId / currentPrice)
  // ----------------------------------------------------
  console.log('👉 [7/7] Testing auction:bid_updated Payload Parsing & Cache Leading Bidder Update...');

  const canonicalPayload = {
    auctionId: 'auc-001',
    bidId: 'bid-99',
    newBidderId: 'user-lead-99',
    previousBidderId: 'user-prev-1',
    currentPrice: '25000000',
    currency: 'VND',
    bidTime: '2026-12-01T10:00:00.000Z',
    version: 9,
  };
  const parsedCanonical = parseAuctionBidUpdatedPayload(canonicalPayload);
  assert.strictEqual(parsedCanonical.auctionId, 'auc-001');
  assert.strictEqual(parsedCanonical.bidderId, 'user-lead-99');
  assert.strictEqual(parsedCanonical.currentPrice, '25000000');
  assert.strictEqual(parsedCanonical.previousBidderId, 'user-prev-1');
  assert.strictEqual(parsedCanonical.bidTime, '2026-12-01T10:00:00.000Z');
  assert.strictEqual(parsedCanonical.version, 9);

  // Backward compatibility with legacy bidderId/amount fields
  const legacyPayload = {
    auctionId: 'auc-001',
    bidderId: 'user-legacy',
    amount: '24000000',
    version: 8,
  };
  const parsedLegacy = parseAuctionBidUpdatedPayload(legacyPayload);
  assert.strictEqual(parsedLegacy.bidderId, 'user-legacy');
  assert.strictEqual(parsedLegacy.currentPrice, '24000000');
  assert.strictEqual(parsedLegacy.version, 8);

  // Precedence: newBidderId & currentPrice must win over bidderId & amount
  const mixedPayload = {
    auctionId: 'auc-001',
    newBidderId: 'user-new',
    bidderId: 'user-old',
    currentPrice: '26000000',
    amount: '25000000',
    version: 10,
  };
  const parsedMixed = parseAuctionBidUpdatedPayload(mixedPayload);
  assert.strictEqual(parsedMixed.bidderId, 'user-new');
  assert.strictEqual(parsedMixed.currentPrice, '26000000');

  // Cache updater simulation matching useAuctionSocket handleBidUpdated
  const applyBidToAuctionCache = (oldAuction, payload) => {
    if (!oldAuction || (typeof payload.version === 'number' && payload.version <= oldAuction.version)) {
      return oldAuction;
    }
    const normalized = parseAuctionBidUpdatedPayload(payload);
    return {
      ...oldAuction,
      currentPrice: normalized.currentPrice ?? oldAuction.currentPrice,
      leadingBidderId: normalized.bidderId ?? oldAuction.leadingBidderId,
      version: payload.version ?? oldAuction.version,
    };
  };

  const initialCachedAuction = {
    id: 'auc-001',
    currentPrice: '23500000',
    leadingBidderId: 'user-prev-1',
    version: 8,
  };
  const staleApplied = applyBidToAuctionCache(initialCachedAuction, legacyPayload);
  assert.strictEqual(staleApplied, initialCachedAuction, 'Stale version must not mutate cached auction');

  const updatedAuction = applyBidToAuctionCache(initialCachedAuction, canonicalPayload);
  assert.strictEqual(updatedAuction.currentPrice, '25000000');
  assert.strictEqual(updatedAuction.leadingBidderId, 'user-lead-99');
  assert.strictEqual(updatedAuction.version, 9);

  console.log('  ✅ auction:bid_updated payload parsing & cache update verified!\n');

  // ----------------------------------------------------
  // Test 8: [BATCH-2] First-Bid Realtime Transition & Bids Prefix Query Key
  // ----------------------------------------------------
  console.log('👉 [8/8] Testing First-Bid Realtime Transition & Bids Prefix Query Key...');

  // Simulate Bidder B screen before any bids: totalBids = 0, no leadingBidderId
  const noBidsYet = resolveAuctionHasBids({
    totalBids: 0,
    latestBidderId: null,
    auctionLeadingBidderId: null,
  });
  assert.strictEqual(noBidsYet, false);
  assert.strictEqual(
    calculateMinimumBid('500000', '500000', '5000', noBidsYet),
    '500000',
    'With 0 bids, minimum allowed bid equals startingPrice (500.000)'
  );

  // Bidder A places 1st bid (500.000). Socket updates latestBidderId while cached bidsPage.total is still 0.
  const afterFirstSocketBid = resolveAuctionHasBids({
    totalBids: 0,
    latestBidderId: '41c50000-0000-4000-8000-000000001414',
    auctionLeadingBidderId: '41c50000-0000-4000-8000-000000001414',
  });
  assert.strictEqual(afterFirstSocketBid, true, 'Socket leadingBidderId must mark hasBids = true even before GET /bids finishes');
  assert.strictEqual(
    calculateMinimumBid('500000', '500000', '5000', afterFirstSocketBid),
    '505000',
    'After 1st bid at 500.000 (+5.000 step), Bidder B minimum must immediately become 505.000'
  );
  assert.deepStrictEqual(
    calculateQuickSteps('500000', '500000', '5000', afterFirstSocketBid),
    { step1: '505000', step2: '510000', step5: '525000' },
    'Quick steps must immediately shift to 505k / 510k / 525k after 1st bid'
  );

  // Query key prefix check: AUCTION_QUERY_KEYS.bids(id) / bidsRoot(id) must match paginated key
  const bidsRootKey = AUCTION_QUERY_KEYS.bidsRoot('auc-123');
  const bidsNoParamsKey = AUCTION_QUERY_KEYS.bids('auc-123');
  const bidsPaginatedKey = AUCTION_QUERY_KEYS.bids('auc-123', { page: 1, pageSize: 10 });
  assert.deepStrictEqual(bidsRootKey, ['auctions', 'detail', 'auc-123', 'bids']);
  assert.deepStrictEqual(bidsNoParamsKey, bidsRootKey, 'bids(id) without params must NOT append undefined element');
  assert.strictEqual(bidsRootKey.length, 4);
  for (let i = 0; i < bidsRootKey.length; i += 1) {
    assert.strictEqual(
      bidsPaginatedKey[i],
      bidsRootKey[i],
      `Paginated bids key must start with prefix element ${i}`
    );
  }
  console.log('  ✅ First-bid transition & bids prefix query key verified!\n');

  console.log('====================================================');
  console.log('🎉 ALL BID & REALTIME SOCKET TESTS PASSED! [WEB-AUC-02]');
  console.log('====================================================\n');
}

testAuctionBidModule().catch((err) => {
  console.error('\n❌ BID MODULE TEST SUITE FAILED:', err);
  process.exit(1);
});
