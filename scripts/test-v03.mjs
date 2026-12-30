import http from 'node:http';
import assert from 'node:assert';

globalThis.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {},
};

async function testV03Sync() {
  console.log('====================================================');
  console.log('🧪 RUNNING V0.3 BUSINESS UPGRADES TEST SUITE');
  console.log('====================================================\n');

  const {
    calculateFourTierDeposit,
    parseAuctionBidUpdatedPayload,
  } = await import('../src/features/auctions/utils/auctionHelpers.ts');

  const {
    buildCreatePaymentBody,
    resolvePaymentMethod,
  } = await import('../src/features/payments/utils/paymentHelpers.ts');

  const {
    getNotificationTarget,
    getNotificationTypeMeta,
  } = await import('../src/features/notifications/utils/notificationHelpers.ts');

  const { stripMarkdown } = await import('../src/lib/markdown.ts');

  // 1. 4-tier deposit BigInt calculation
  console.log('👉 [1/4] Testing 4-tier Deposit BigInt Calculation...');
  assert.deepStrictEqual(calculateFourTierDeposit('5000000'), {
    bps: 500,
    percent: 5,
    depositAmount: '250000',
  });
  assert.deepStrictEqual(calculateFourTierDeposit('12000000'), {
    bps: 1000,
    percent: 10,
    depositAmount: '1200000',
  });
  assert.deepStrictEqual(calculateFourTierDeposit('50000000'), {
    bps: 1500,
    percent: 15,
    depositAmount: '7500000',
  });
  assert.deepStrictEqual(calculateFourTierDeposit('200000000'), {
    bps: 2000,
    percent: 20,
    depositAmount: '40000000',
  });
  console.log('  ✅ 4-tier deposit calculation passed!\n');

  // 2. Soft-Close Socket payload & CARD payment helpers
  console.log('👉 [2/4] Testing Soft-Close Payload & CARD Payment Helpers...');
  const bidNorm = parseAuctionBidUpdatedPayload({
    auctionId: 'auc-1',
    newBidderId: 'user-2',
    currentPrice: '10500000',
    version: 3,
    endTime: '2026-12-28T12:02:00.000Z',
    extended: true,
    extensionCount: 2,
  });
  assert.strictEqual(bidNorm.endTime, '2026-12-28T12:02:00.000Z');
  assert.strictEqual(bidNorm.extended, true);
  assert.strictEqual(bidNorm.extensionCount, 2);

  const cardBody = buildCreatePaymentBody('ord-1', 'CARD', 'card-1');
  assert.deepStrictEqual(cardBody, {
    orderId: 'ord-1',
    paymentMethod: 'CARD',
    cardId: 'card-1',
  });
  assert.strictEqual(
    resolvePaymentMethod({ paymentMethod: 'CARD', paymentUrl: null }),
    'CARD'
  );
  console.log('  ✅ Soft-Close payload & CARD payment helpers passed!\n');

  // 3. New NotificationType mappings & Markdown stripping
  console.log('👉 [3/4] Testing v0.3 NotificationType Targets, Labels & stripMarkdown...');
  assert.strictEqual(
    getNotificationTarget('ORDER_COMPLETED', { orderId: 'ord-9999' }),
    '/orders/ord-9999'
  );
  assert.strictEqual(
    getNotificationTarget('SELLER_APPLICATION_UPDATE', { status: 'PENDING' }),
    '/admin/seller-applications'
  );
  assert.strictEqual(
    getNotificationTarget('SELLER_APPLICATION_UPDATE', { status: 'APPROVED' }),
    '/become-seller'
  );
  assert.strictEqual(
    getNotificationTarget('SELLER_APPLICATION_UPDATE', { status: 'REJECTED' }),
    '/become-seller'
  );
  assert.strictEqual(
    getNotificationTarget('DEPOSIT_HELD', { auctionId: 'auc-8888' }),
    '/auctions/auc-8888'
  );
  assert.strictEqual(getNotificationTypeMeta('DEPOSIT_REFUNDED').label, 'Hoàn tiền cọc');
  assert.strictEqual(getNotificationTypeMeta('DEPOSIT_FORFEITED').label, 'Tịch thu tiền cọc');
  assert.strictEqual(
    stripMarkdown(
      '### Thủ công Anh Quốc\nYên xe đạp **Brooks B17** - *da bò*\n- [Xem thêm](https://a.test)\n> Ghi chú'
    ),
    'Thủ công Anh Quốc Yên xe đạp Brooks B17 - da bò Xem thêm Ghi chú'
  );
  assert.strictEqual(stripMarkdown(null), '');
  console.log('  ✅ v0.3 NotificationType targets, labels & stripMarkdown passed!\n');

  // 4. Mock HTTP API checks for v0.3 endpoints
  console.log('👉 [4/4] Testing v0.3 API Endpoints (SavedCard, Deposit, KYC, Admin Delivery)...');
  const mockServer = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');

    if (req.url === '/api/payment-methods/cards' && req.method === 'GET') {
      res.end(JSON.stringify({ items: [{ id: 'card-1', userId: 'u1', cardBrand: 'VISA', cardHolderName: 'DEMO', last4: '4242', expiryMonth: 12, expiryYear: 2028, isDefault: true, createdAt: '2026-12-28T00:00:00.000Z' }] }));
      return;
    }
    if (req.url === '/api/deposits' && req.method === 'POST') {
      assert.ok(req.headers['idempotency-key'], 'POST /api/deposits must send Idempotency-Key');
      res.statusCode = 201;
      res.end(JSON.stringify({ id: 'dep-1', auctionId: 'auc-1', userId: 'u1', cardId: 'card-1', cardBrand: 'VISA', cardLast4: '4242', amount: '250000', currency: 'VND', status: 'HELD', heldAt: '2026-12-28T00:00:00.000Z' }));
      return;
    }
    if (req.url === '/api/auctions/auc-1/deposit-status' && req.method === 'GET') {
      res.end(JSON.stringify({ auctionId: 'auc-1', depositRequired: true, depositRateBps: 500, depositAmount: '250000', hasDeposit: true, depositStatus: 'HELD' }));
      return;
    }
    if (req.url === '/api/admin/orders/ord-1/deliver' && req.method === 'POST') {
      res.end(JSON.stringify({ id: 'ord-1', auctionId: 'auc-1', productId: 'prod-1', buyerId: 'u1', sellerId: 's1', totalAmount: '5000000', currency: 'VND', status: 'COMPLETED', productTitle: 'Item', productThumbnail: null }));
      return;
    }
    if (req.url === '/api/admin/seller-applications/app-1/review' && req.method === 'PATCH') {
      res.end(JSON.stringify({ id: 'app-1', userId: 'u1', status: 'APPROVED', shopName: 'Shop', businessDescription: 'Desc', phone: '0901234567', address: 'HN', businessLicenseUrl: 'https://example.com/a.jpg', createdAt: '2026-12-28T00:00:00.000Z', updatedAt: '2026-12-28T00:00:00.000Z' }));
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found', requestId: 'r0' }));
  });

  await new Promise((resolve) => mockServer.listen(9891, '127.0.0.1', resolve));

  try {
    const { apiClient } = await import('../src/api/client.ts');
    const { paymentApi } = await import('../src/api/payment.api.ts');
    const { auctionApi } = await import('../src/api/auction.api.ts');
    const { adminApi } = await import('../src/api/admin.api.ts');

    apiClient.defaults.baseURL = 'http://127.0.0.1:9891';

    const cards = await paymentApi.getSavedCards();
    assert.strictEqual(cards.items.length, 1);

    const dep = await paymentApi.createDeposit({ auctionId: 'auc-1', cardId: 'card-1' }, 'idem-key-12345');
    assert.strictEqual(dep.status, 'HELD');

    const depStatus = await auctionApi.getAuctionDepositStatus('auc-1');
    assert.strictEqual(depStatus.depositStatus, 'HELD');

    const delivered = await adminApi.deliverAdminOrder('ord-1', 'OK');
    assert.strictEqual(delivered.status, 'COMPLETED');

    const reviewed = await adminApi.reviewSellerApplication('app-1', { status: 'APPROVED' });
    assert.strictEqual(reviewed.status, 'APPROVED');

    console.log('  ✅ v0.3 API endpoints verified!\n');
  } finally {
    mockServer.close();
  }

  console.log('====================================================');
  console.log('🎉 ALL V0.3 TESTS PASSED SUCCESSFULLY!');
  console.log('====================================================');
}

testV03Sync().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});

