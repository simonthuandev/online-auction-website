import http from 'node:http';
import assert from 'node:assert';

globalThis.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {},
};

async function testAiIntegration() {
  console.log('====================================================');
  console.log('🧪 RUNNING AI INTEGRATION TEST SUITE [WEB-AI-01]');
  console.log('====================================================\n');

  const { getNotificationTarget } = await import(
    '../src/features/notifications/utils/notificationHelpers.ts'
  );
  const { getFraudReasonLabel, formatFraudFeatureValue } = await import(
    '../src/features/ai/utils/fraudLabels.ts'
  );

  // 1. FRAUD_ALERT deep-link routing
  console.log('👉 [1/3] Testing FRAUD_ALERT Notification Routing...');
  assert.strictEqual(
    getNotificationTarget('FRAUD_ALERT', { caseId: 'case-123' }),
    '/admin/fraud?caseId=case-123'
  );
  assert.strictEqual(
    getNotificationTarget('FRAUD_ALERT', { auctionId: 'auc-999' }),
    '/admin/fraud'
  );
  assert.strictEqual(
    getNotificationTarget('FRAUD_ALERT', {}),
    '/admin/fraud'
  );
  console.log('  ✅ FRAUD_ALERT routing passed!\n');

  // 2. Fraud reason & feature formatting
  console.log('👉 [2/3] Testing Fraud Reason Labels & Feature Formatting...');
  assert.strictEqual(
    getFraudReasonLabel('high_seller_concentration'),
    'Tập trung đặt giá bất thường cho cùng 1 người bán'
  );
  assert.strictEqual(getFraudReasonLabel('unknown_reason'), 'unknown_reason');
  assert.strictEqual(formatFraudFeatureValue('bidder_tendency', 0.852), '85.2%');
  assert.strictEqual(formatFraudFeatureValue('early_bidding', 1), 'Có (trong 25% đầu phiên)');
  assert.strictEqual(formatFraudFeatureValue('early_bidding', 0.125), '12.5% tiến độ');
  assert.strictEqual(
    formatFraudFeatureValue('auction_bids', 2.5),
    '2.50x trung bình danh mục'
  );
  assert.ok(formatFraudFeatureValue('auction_starting_price', 1500000).includes('1.500.000'));
  assert.strictEqual(formatFraudFeatureValue('auction_duration', 14400), '4.0 giờ');
  assert.strictEqual(formatFraudFeatureValue('auction_duration', 1800), '30 phút');
  assert.strictEqual(
    formatFraudFeatureValue('successive_outbidding', null),
    'Không áp dụng (hệ thống đã chặn)'
  );
  console.log('  ✅ Fraud labels & formatting passed!\n');

  // 3. Mock HTTP API checks for AI endpoints
  console.log('👉 [3/3] Testing AI API Client Endpoints (Recommendations, Events, Admin Fraud)...');
  const mockServer = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');

    if (req.url?.startsWith('/api/recommendations/for-me') && req.method === 'GET') {
      res.end(
        JSON.stringify({
          items: [{ auctionId: 'auc-1', score: 0.88 }],
          source: 'hybrid',
        })
      );
      return;
    }
    if (req.url?.startsWith('/api/auctions/auc-1/similar') && req.method === 'GET') {
      res.end(
        JSON.stringify({
          items: [{ auctionId: 'auc-2', score: 0.74 }],
          source: 'content',
        })
      );
      return;
    }
    if (req.url === '/api/events' && req.method === 'POST') {
      assert.ok(req.headers['idempotency-key'], 'POST /api/events must send Idempotency-Key');
      res.statusCode = 202;
      res.end(JSON.stringify({ eventId: 'evt-1', status: 'accepted' }));
      return;
    }
    if (req.url?.startsWith('/api/admin/fraud/cases/stats') && req.method === 'GET') {
      res.end(JSON.stringify({ pending: 2, confirmed: 1, dismissed: 3 }));
      return;
    }
    if (req.url === '/api/admin/fraud/cases/case-1' && req.method === 'GET') {
      res.end(
        JSON.stringify({
          id: 'case-1',
          auctionId: 'auc-1',
          bidderId: 'u-1',
          status: 'PENDING',
          score: 0.82,
          modelVersion: 'random_forest-runtime-v2-45de826-s42',
          createdAt: '2026-12-30T10:00:00.000Z',
          flaggedAt: '2026-12-30T10:00:00.000Z',
          stage: 'post_auction',
          reasons: ['high_seller_concentration'],
          features: { bidder_tendency: 0.9, successive_outbidding: null },
          threshold: 0.550936,
          mode: 'model',
          reviewedBy: null,
          reviewedAt: null,
          note: null,
        })
      );
      return;
    }
    if (req.url === '/api/admin/fraud/cases/case-1' && req.method === 'PATCH') {
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
      });
      req.on('end', () => {
        const body = JSON.parse(raw);
        res.end(
          JSON.stringify({
            id: 'case-1',
            auctionId: 'auc-1',
            bidderId: 'u-1',
            status: body.status,
            score: 0.82,
            modelVersion: 'random_forest-runtime-v2-45de826-s42',
            createdAt: '2026-12-30T10:00:00.000Z',
            flaggedAt: '2026-12-30T10:00:00.000Z',
            stage: 'post_auction',
            reasons: ['high_seller_concentration'],
            features: { bidder_tendency: 0.9 },
            threshold: 0.550936,
            mode: 'model',
            reviewedBy: 'admin-1',
            reviewedAt: '2026-12-30T10:05:00.000Z',
            note: body.note,
          })
        );
      });
      return;
    }
    if (req.url?.startsWith('/api/admin/fraud/cases') && req.method === 'GET') {
      res.end(
        JSON.stringify({
          items: [
            {
              id: 'case-1',
              auctionId: 'auc-1',
              bidderId: 'u-1',
              status: 'PENDING',
              score: 0.82,
              reasons: ['high_seller_concentration'],
              modelVersion: 'random_forest-runtime-v2-45de826-s42',
              createdAt: '2026-12-30T10:00:00.000Z',
              flaggedAt: '2026-12-30T10:00:00.000Z',
            },
          ],
          page: 1,
          pageSize: 20,
          total: 1,
        })
      );
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found', requestId: 'r0' }));
  });

  await new Promise((resolve) => mockServer.listen(9892, '127.0.0.1', resolve));

  try {
    const { apiClient } = await import('../src/api/client.ts');
    const { aiApi } = await import('../src/api/ai.api.ts');

    apiClient.defaults.baseURL = 'http://127.0.0.1:9892';

    const forMe = await aiApi.getForMeRecommendations(4);
    assert.strictEqual(forMe.source, 'hybrid');
    assert.strictEqual(forMe.items[0].auctionId, 'auc-1');

    const similar = await aiApi.getSimilarAuctions('auc-1', 4);
    assert.strictEqual(similar.source, 'content');
    assert.strictEqual(similar.items[0].auctionId, 'auc-2');

    const evt = await aiApi.trackEvent(
      { auctionId: 'auc-1', type: 'watch', occurredAt: '2026-12-30T10:00:00.000Z' },
      'ai-idem-key-12345'
    );
    assert.strictEqual(evt.status, 'accepted');

    const stats = await aiApi.getAdminFraudStats();
    assert.deepStrictEqual(stats, { pending: 2, confirmed: 1, dismissed: 3 });

    const page = await aiApi.getAdminFraudCases({ status: 'PENDING', page: 1, pageSize: 20 });
    assert.strictEqual(page.total, 1);

    const detail = await aiApi.getAdminFraudCaseDetail('case-1');
    assert.strictEqual(detail.mode, 'model');

    const reviewed = await aiApi.reviewAdminFraudCase('case-1', {
      status: 'CONFIRMED',
      note: 'Đã đối chiếu lịch sử đặt giá',
    });
    assert.strictEqual(reviewed.status, 'CONFIRMED');
    assert.strictEqual(reviewed.note, 'Đã đối chiếu lịch sử đặt giá');

    console.log('  ✅ AI API client endpoints verified!\n');
  } finally {
    mockServer.close();
  }

  console.log('====================================================');
  console.log('🎉 ALL AI INTEGRATION TESTS PASSED SUCCESSFULLY!');
  console.log('====================================================');
}

testAiIntegration().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
