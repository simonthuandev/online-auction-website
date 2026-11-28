import http from 'node:http';
import assert from 'node:assert';
import { QueryClient } from '@tanstack/react-query';

// Polyfill minimal browser globals for testing
globalThis.localStorage = {
  getItem: () => null,
  setItem: () => { },
  removeItem: () => { },
  clear: () => { },
};

async function testNotificationModule() {
  console.log('====================================================');
  console.log('🧪 RUNNING NOTIFICATION MODULE TEST SUITE [WEB-NOTIF-01]');
  console.log('====================================================\n');

  const {
    parseNotificationFilters,
    buildNotificationSearchParams,
    formatUnreadBadge,
    getNotificationTarget,
    parseIncomingNotification,
    shouldPrependToFilter,
  } = await import('../src/features/notifications/utils/notificationHelpers.ts');

  const { applyIncomingNotificationToCache } = await import(
    '../src/features/notifications/hooks/useNotificationSocket.ts'
  );

  const { getNotifSocket } = await import('../src/lib/socket.ts');

  // ----------------------------------------------------
  // Test 1: Navigation Target Resolution for all 4 types & Edge Cases
  // ----------------------------------------------------
  console.log('👉 [1/7] Testing getNotificationTarget for 4 Types & Missing Metadata...');
  assert.strictEqual(
    getNotificationTarget('OUTBID', { auctionId: 'auc-1234-5678' }),
    '/auctions/auc-1234-5678'
  );
  assert.strictEqual(
    getNotificationTarget('AUCTION_WON', { auctionId: 'auc-9999-0000' }),
    '/auctions/auc-9999-0000'
  );
  assert.strictEqual(
    getNotificationTarget('AUCTION_ENDED', { auctionId: 'auc-end-1111' }),
    '/auctions/auc-end-1111'
  );
  assert.strictEqual(
    getNotificationTarget('PAYMENT_SUCCESS', { orderId: 'ord-5555-6666' }),
    '/orders/ord-5555-6666'
  );

  // Missing metadata, invalid ID, or unknown type -> null (no error, no navigation)
  assert.strictEqual(getNotificationTarget('OUTBID', null), null);
  assert.strictEqual(getNotificationTarget('OUTBID', {}), null);
  assert.strictEqual(getNotificationTarget('OUTBID', { auctionId: '../etc/passwd' }), null);
  assert.strictEqual(getNotificationTarget('PAYMENT_SUCCESS', { auctionId: 'wrong-key' }), null);
  assert.strictEqual(getNotificationTarget('UNKNOWN_TYPE', { auctionId: 'auc-1234' }), null);
  console.log('  ✅ Notification navigation target resolution passed!\n');

  // ----------------------------------------------------
  // Test 2: Badge Formatting (99+) & URL Filter Sync
  // ----------------------------------------------------
  console.log('👉 [2/7] Testing Badge Formatting (99+) & URL Filter Sync...');
  assert.strictEqual(formatUnreadBadge(0), null);
  assert.strictEqual(formatUnreadBadge(7), '7');
  assert.strictEqual(formatUnreadBadge(99), '99');
  assert.strictEqual(formatUnreadBadge(150), '99+');

  const parsed = parseNotificationFilters(new URLSearchParams('status=UNREAD&page=-3&pageSize=500'));
  assert.strictEqual(parsed.status, 'UNREAD');
  assert.strictEqual(parsed.page, 1, 'Negative page resets to 1');
  assert.strictEqual(parsed.pageSize, 20, 'Out-of-range pageSize resets to 20');

  const resetUrl = buildNotificationSearchParams({ page: 1, pageSize: 20, status: 'READ' });
  assert.strictEqual(resetUrl.get('status'), 'READ');
  assert.strictEqual(resetUrl.get('page'), null);
  console.log('  ✅ Badge formatting & URL filter sync passed!\n');

  // ----------------------------------------------------
  // Test 3: Dedupe, Filter-Aware Prepend & Malformed Payload Safety
  // ----------------------------------------------------
  console.log('👉 [3/7] Testing Dedupe, Filter-Aware Prepend & Malformed Payload Safety...');
  assert.strictEqual(parseIncomingNotification(null), null);
  assert.strictEqual(parseIncomingNotification({ title: 'missing id' }), null);

  const validIncoming = parseIncomingNotification({
    id: 'notif-1',
    userId: 'user-1',
    title: 'Bạn đã bị vượt giá',
    message: 'Phiên iPhone 16 vừa có giá mới <b>20.000.000 đ</b>',
    type: 'OUTBID',
    isRead: false,
    metadata: { auctionId: 'auc-1234' },
    createdAt: '2026-11-28T10:00:00.000Z',
  });
  assert.ok(validIncoming);
  // Plain text preserved (no HTML stripping/injection, rendered safely by React text nodes)
  assert.strictEqual(
    validIncoming.message,
    'Phiên iPhone 16 vừa có giá mới <b>20.000.000 đ</b>'
  );

  assert.strictEqual(shouldPrependToFilter(undefined), true);
  assert.strictEqual(shouldPrependToFilter('UNREAD'), true);
  assert.strictEqual(shouldPrependToFilter('READ'), false);

  const qc = new QueryClient();
  qc.setQueryData(['notifications', 'unreadCount'], 2);
  qc.setQueryData(['notifications', 'list', { page: 1, pageSize: 20, status: undefined }], {
    items: [],
    page: 1,
    pageSize: 20,
    total: 0,
  });
  qc.setQueryData(['notifications', 'list', { page: 1, pageSize: 20, status: 'UNREAD' }], {
    items: [],
    page: 1,
    pageSize: 20,
    total: 0,
  });
  qc.setQueryData(['notifications', 'list', { page: 1, pageSize: 20, status: 'READ' }], {
    items: [],
    page: 1,
    pageSize: 20,
    total: 0,
  });

  const seenIds = new Set();
  const addedFirst = applyIncomingNotificationToCache(qc, validIncoming, seenIds);
  assert.strictEqual(addedFirst, true);
  assert.strictEqual(qc.getQueryData(['notifications', 'unreadCount']), 3);
  assert.strictEqual(
    qc.getQueryData(['notifications', 'list', { page: 1, pageSize: 20, status: undefined }]).items.length,
    1
  );
  assert.strictEqual(
    qc.getQueryData(['notifications', 'list', { page: 1, pageSize: 20, status: 'UNREAD' }]).items.length,
    1
  );
  assert.strictEqual(
    qc.getQueryData(['notifications', 'list', { page: 1, pageSize: 20, status: 'READ' }]).items.length,
    0,
    'Must NOT prepend to READ filter cache'
  );

  // Duplicate event with same ID must be ignored
  const addedDup = applyIncomingNotificationToCache(qc, validIncoming, seenIds);
  assert.strictEqual(addedDup, false, 'Duplicate notification.id must be deduped');
  assert.strictEqual(qc.getQueryData(['notifications', 'unreadCount']), 3, 'Unread count must not double increment');
  console.log('  ✅ Dedupe, filter-aware prepend & malformed payload safety passed!\n');

  // ----------------------------------------------------
  // Test 4: Socket Singleton & Listener Cleanup (No Duplicate Listeners)
  // ----------------------------------------------------
  console.log('👉 [4/7] Testing Socket Singleton & Listener Cleanup...');
  const sock1 = getNotifSocket('token-abc');
  const sock2 = getNotifSocket();
  assert.strictEqual(sock1, sock2, 'getNotifSocket must return the same singleton');

  const dummyHandler = () => { };
  sock1.on('notification:new', dummyHandler);
  assert.strictEqual(sock1.listeners('notification:new').length, 1);
  sock1.off('notification:new', dummyHandler);
  assert.strictEqual(sock1.listeners('notification:new').length, 0, 'Cleanup must remove listener cleanly');
  console.log('  ✅ Socket singleton & listener cleanup passed!\n');

  // ----------------------------------------------------
  // Test 5, 6, 7: REST Integration (total from pageSize=1, markRead, 404 & rollback)
  // ----------------------------------------------------
  console.log('👉 [5/7] Testing Notification REST API: Unread Count via pageSize=1 & total...');
  let capturedUnreadQuery = '';
  let capturedListQuery = '';

  const mockServer = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');

    if (req.url?.startsWith('/api/notifications?') && req.method === 'GET') {
      if (req.url.includes('status=UNREAD') && req.url.includes('pageSize=1')) {
        capturedUnreadQuery = req.url;
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            items: [{ id: 'n1', userId: 'u1', title: 'T1', message: 'M1', type: 'OUTBID', isRead: false, metadata: {}, createdAt: '2026-11-28T10:00:00.000Z' }],
            page: 1,
            pageSize: 1,
            total: 42,
          })
        );
        return;
      }

      capturedListQuery = req.url;
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          items: [
            { id: 'n1', userId: 'u1', title: 'T1', message: 'M1', type: 'OUTBID', isRead: false, metadata: { auctionId: 'auc-1' }, createdAt: '2026-11-28T10:00:00.000Z' },
          ],
          page: 1,
          pageSize: 20,
          total: 1,
        })
      );
      return;
    }

    if (req.url === '/api/notifications/n1/read' && req.method === 'PATCH') {
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          id: 'n1',
          userId: 'u1',
          title: 'T1',
          message: 'M1',
          type: 'OUTBID',
          isRead: true,
          metadata: { auctionId: 'auc-1' },
          createdAt: '2026-11-28T10:00:00.000Z',
        })
      );
      return;
    }

    if (req.url === '/api/notifications/fail-500/read' && req.method === 'PATCH') {
      res.statusCode = 500;
      res.end(JSON.stringify({ code: 'INTERNAL_ERROR', message: 'DB error', requestId: 'r500' }));
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found', requestId: 'r404' }));
  });

  await new Promise((resolve) => mockServer.listen(9883, '127.0.0.1', resolve));

  try {
    const { apiClient } = await import('../src/api/client.ts');
    const { notificationApi } = await import('../src/api/notification.api.ts');
    apiClient.defaults.baseURL = 'http://127.0.0.1:9883';

    // 5.1 Unread count reads `total` from pageSize=1 response (42, even though items.length === 1)
    const unreadTotal = await notificationApi.getUnreadCount();
    assert.strictEqual(unreadTotal, 42, 'Must read total (42) from pageSize=1 response');
    assert.ok(capturedUnreadQuery.includes('status=UNREAD'));
    assert.ok(capturedUnreadQuery.includes('pageSize=1'));

    // 5.2 List query never sends userId
    const page = await notificationApi.getNotifications({ page: 1, pageSize: 20 });
    assert.strictEqual(page.items.length, 1);
    assert.strictEqual(capturedListQuery.includes('userId='), false);
    console.log('  ✅ Unread count via total & REST list passed!\n');

    // 6. Mark Read & Optimistic Rollback simulation
    console.log('👉 [6/7] Testing Mark Read & Optimistic Rollback...');
    const readRes = await notificationApi.markNotificationRead('n1');
    assert.strictEqual(readRes.isRead, true);

    let failedErr = null;
    try {
      await notificationApi.markNotificationRead('fail-500');
    } catch (e) {
      failedErr = e;
    }
    assert.strictEqual(failedErr?.statusCode, 500);
    console.log('  ✅ Mark read & error propagation for rollback passed!\n');

    // 7. Reconnect invalidation check
    console.log('👉 [7/7] Testing Reconnect Query Invalidation...');
    const { setQueryClientForSockets } = await import('../src/lib/socket.ts');
    let invalidatedNotifications = false;
    const mockQc = {
      invalidateQueries: ({ queryKey }) => {
        if (Array.isArray(queryKey) && queryKey[0] === 'notifications') {
          invalidatedNotifications = true;
        }
        return Promise.resolve();
      },
    };
    setQueryClientForSockets(mockQc);
    // Simulate Manager reconnect event on notifSocket singleton
    sock1.io.emit('reconnect', 1);
    assert.strictEqual(invalidatedNotifications, true, 'Reconnect must invalidate notifications queries');
    console.log('  ✅ Reconnect query invalidation passed!\n');
  } finally {
    mockServer.close();
  }

  console.log('====================================================');
  console.log('🎉 ALL NOTIFICATION MODULE TESTS PASSED SUCCESSFULLY!');
  console.log('====================================================');
}

testNotificationModule().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});

