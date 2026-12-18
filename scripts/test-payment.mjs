import http from 'node:http';
import assert from 'node:assert';

// Polyfill minimal browser globals for testing
globalThis.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {},
};

async function testPaymentModule() {
  console.log('====================================================');
  console.log('🧪 RUNNING PAYMENT MODULE TEST SUITE [WEB-PAY-01]');
  console.log('====================================================\n');

  const {
    isVnpayEnabled,
    isSafePaymentRedirectUrl,
    getOrCreatePaymentKey,
    shouldPollPayment,
    resolvePaymentMethod,
    canRetryPayment,
    buildCreatePaymentBody,
    getPaymentStatusMeta,
    VNPAY_PENDING_ORDER_STORAGE_KEY,
    saveVnpayPendingOrderId,
    getVnpayPendingOrderId,
    clearVnpayPendingOrderId,
    extractOrderIdFromVnpayQuery,
    extractVnpayQueryParams,
    isOrderSettledStatus,
    shouldContinueReturnOrderPoll,
    classifyVnpayReturnResponse,
  } = await import('../src/features/payments/utils/paymentHelpers.ts');

  const { getOrderErrorStatusCode } = await import(
    '../src/features/orders/utils/orderHelpers.ts'
  );

  // ----------------------------------------------------
  // Test 1: Feature Flag VITE_ENABLE_VNPAY & Safe Redirect URL
  // ----------------------------------------------------
  console.log('👉 [1/9] Testing VITE_ENABLE_VNPAY Flag & Safe Redirect URL...');
  assert.strictEqual(isVnpayEnabled(undefined), false, 'Unset flag must disable VNPay');
  assert.strictEqual(isVnpayEnabled('false'), false, 'false flag must disable VNPay');
  assert.strictEqual(isVnpayEnabled('TRUE'), false, 'Only exact "true" enables VNPay');
  assert.strictEqual(isVnpayEnabled('true'), true, '"true" must enable VNPay');

  assert.strictEqual(
    isSafePaymentRedirectUrl('https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_Amount=10000000'),
    true
  );
  assert.strictEqual(isSafePaymentRedirectUrl('javascript:alert(1)'), false);
  assert.strictEqual(isSafePaymentRedirectUrl(null), false);
  console.log('  ✅ Feature flag & redirect URL validation passed!\n');

  // ----------------------------------------------------
  // Test 2: Idempotency-Key Reuse on Retry & Rotation on Method Switch
  // ----------------------------------------------------
  console.log('👉 [2/9] Testing Idempotency-Key Persistence & Rotation...');
  const k1 = getOrCreatePaymentKey(null, 'ord-1', 'COD');
  assert.ok(k1.key.length >= 8 && k1.key.length <= 128);

  // Retry with same orderId & method MUST keep identical key
  const k1Retry = getOrCreatePaymentKey(k1, 'ord-1', 'COD');
  assert.strictEqual(k1Retry.key, k1.key, 'Retry must preserve same Idempotency-Key');

  // Switching paymentMethod MUST generate a new key
  const k2Switch = getOrCreatePaymentKey(k1, 'ord-1', 'VNPAY');
  assert.notStrictEqual(
    k2Switch.key,
    k1.key,
    'Switching paymentMethod must generate a new Idempotency-Key'
  );
  console.log('  ✅ Idempotency-Key persistence & rotation passed!\n');

  // ----------------------------------------------------
  // Test 3: Strict POST Body (No amount) & Polling Stop Rules
  // ----------------------------------------------------
  console.log('👉 [3/9] Testing Strict Request Body & Polling Rules...');
  const body = buildCreatePaymentBody('  ord-123  ', 'COD');
  assert.deepStrictEqual(body, { orderId: 'ord-123', paymentMethod: 'COD' });
  assert.strictEqual('amount' in body, false, 'POST body must NEVER contain amount');

  assert.strictEqual(shouldPollPayment('PENDING'), true, 'Must poll while PENDING');
  assert.strictEqual(shouldPollPayment('SUCCESS'), false, 'Must stop polling on SUCCESS');
  assert.strictEqual(shouldPollPayment('FAILED'), false, 'Must stop polling on FAILED');
  assert.strictEqual(shouldPollPayment('EXPIRED'), false, 'Must stop polling on EXPIRED');

  assert.strictEqual(getPaymentStatusMeta('PENDING').label, 'Đang chờ xác nhận');
  assert.strictEqual(getPaymentStatusMeta('SUCCESS').label, 'Thanh toán thành công');

  // Disambiguate VNPay EXPIRED / FAILED vs COD PENDING (never guess COD when URL is null)
  assert.strictEqual(
    resolvePaymentMethod({ paymentMethod: 'VNPAY', paymentUrl: null }),
    'VNPAY',
    'Expired/failed VNPay attempt with paymentUrl=null must still resolve to VNPAY'
  );
  assert.strictEqual(
    resolvePaymentMethod({ paymentMethod: 'COD', paymentUrl: null }),
    'COD'
  );
  assert.strictEqual(
    resolvePaymentMethod({ paymentUrl: 'https://sandbox.vnpayment.vn/pay' }),
    'VNPAY'
  );
  assert.strictEqual(
    resolvePaymentMethod({ paymentMethod: null, paymentUrl: null }),
    null,
    'Missing paymentMethod with paymentUrl=null must return null, never guess COD'
  );

  assert.strictEqual(canRetryPayment(undefined, true), true);
  assert.strictEqual(canRetryPayment({ status: 'EXPIRED' }, false), true);
  assert.strictEqual(canRetryPayment({ status: 'FAILED' }, false), true);
  assert.strictEqual(canRetryPayment({ status: 'PENDING' }, false), false);
  assert.strictEqual(canRetryPayment({ status: 'SUCCESS' }, false), false);
  console.log('  ✅ Strict body, method disambiguation & retry rules passed!\n');

  // ----------------------------------------------------
  // Test 4, 5, 6: API Integration (404 -> create COD -> reload PENDING -> 409 -> 501 -> confirmCod)
  // ----------------------------------------------------
  console.log('👉 [4/9] Testing Payment API: 404 Initial State, POST COD (Idempotency-Key), & Reload...');
  let paymentCreated = false;
  let capturedPostBody = null;
  let capturedIdempotencyKey = null;

  const mockServer = http.createServer((req, res) => {
    let rawBody = '';
    req.on('data', (chunk) => {
      rawBody += chunk;
    });
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');

      if (req.url === '/api/payments/order/ord-vnp-expired' && req.method === 'GET') {
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            id: 'pay-vnp-exp',
            orderId: 'ord-vnp-expired',
            userId: 'buyer-1',
            amount: '1500000',
            currency: 'VND',
            status: 'EXPIRED',
            paymentUrl: null,
            paymentMethod: 'VNPAY',
            expiresAt: '2026-12-17T11:30:00.000Z',
          })
        );
        return;
      }

      if (req.url === '/api/payments/order/ord-1' && req.method === 'GET') {
        if (!paymentCreated) {
          res.statusCode = 404;
          res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'No payment yet', requestId: 'r1' }));
          return;
        }
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            id: 'pay-cod-1',
            orderId: 'ord-1',
            userId: 'buyer-1',
            amount: '1500000',
            currency: 'VND',
            status: 'PENDING',
            paymentUrl: null,
          })
        );
        return;
      }

      if (req.url === '/api/payments' && req.method === 'POST') {
        capturedIdempotencyKey = req.headers['idempotency-key'];
        capturedPostBody = JSON.parse(rawBody);

        if (capturedPostBody.orderId === 'ord-conflict') {
          res.statusCode = 409;
          res.end(JSON.stringify({ code: 'CONFLICT', message: 'Payment already exists', requestId: 'r409' }));
          return;
        }

        if (capturedPostBody.orderId === 'ord-501' && capturedPostBody.paymentMethod === 'VNPAY') {
          res.statusCode = 501;
          res.end(JSON.stringify({ code: 'FEATURE_NOT_IMPLEMENTED', message: 'Not configured', requestId: 'r501' }));
          return;
        }

        paymentCreated = true;
        res.statusCode = 201;
        res.end(
          JSON.stringify({
            id: capturedPostBody.paymentMethod === 'VNPAY' ? 'pay-vnp-1' : 'pay-cod-1',
            orderId: capturedPostBody.orderId,
            userId: 'buyer-1',
            amount: '1500000',
            currency: 'VND',
            status: 'PENDING',
            paymentUrl:
              capturedPostBody.paymentMethod === 'VNPAY'
                ? 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_TxnRef=123'
                : null,
          })
        );
        return;
      }

      if (req.url === '/api/payments/pay-cod-1/cod/confirm' && req.method === 'POST') {
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            id: 'pay-cod-1',
            orderId: 'ord-1',
            userId: 'buyer-1',
            amount: '1500000',
            currency: 'VND',
            status: 'SUCCESS',
            paymentUrl: null,
          })
        );
        return;
      }

      res.statusCode = 404;
      res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found', requestId: 'r0' }));
    });
  });

  await new Promise((resolve) => mockServer.listen(9882, '127.0.0.1', resolve));

  try {
    const { apiClient } = await import('../src/api/client.ts');
    const { paymentApi } = await import('../src/api/payment.api.ts');
    apiClient.defaults.baseURL = 'http://127.0.0.1:9882';

    // 4.1 Initial GET returns 404 (not created yet)
    let initErr = null;
    try {
      await paymentApi.getPaymentByOrderId('ord-1');
    } catch (e) {
      initErr = e;
    }
    assert.strictEqual(getOrderErrorStatusCode(initErr), 404);

    // 4.2 Create COD payment
    const createdCod = await paymentApi.createPayment(
      buildCreatePaymentBody('ord-1', 'COD'),
      k1.key
    );
    assert.strictEqual(createdCod.status, 'PENDING');
    assert.strictEqual(createdCod.id, 'pay-cod-1');
    assert.strictEqual(capturedIdempotencyKey, k1.key, 'Header Idempotency-Key must match');
    assert.deepStrictEqual(capturedPostBody, { orderId: 'ord-1', paymentMethod: 'COD' });
    assert.strictEqual('amount' in capturedPostBody, false);

    // 4.3 Simulated F5 reload: GET returns PENDING payment
    const reloaded = await paymentApi.getPaymentByOrderId('ord-1');
    assert.strictEqual(reloaded.status, 'PENDING');
    assert.strictEqual(reloaded.id, 'pay-cod-1');
    console.log('  ✅ 404 initial state, POST COD & F5 reload persistence passed!\n');

    // 5. VNPay redirect URL & 501 + 409 handling
    console.log('👉 [5/9] Testing VNPay Redirect URL, 501, and 409 Conflict...');
    const createdVnpay = await paymentApi.createPayment(
      buildCreatePaymentBody('ord-vnp', 'VNPAY'),
      k2Switch.key
    );
    assert.strictEqual(isSafePaymentRedirectUrl(createdVnpay.paymentUrl), true);

    let err501 = null;
    try {
      await paymentApi.createPayment(buildCreatePaymentBody('ord-501', 'VNPAY'), k2Switch.key);
    } catch (e) {
      err501 = e;
    }
    assert.strictEqual(getOrderErrorStatusCode(err501), 501);

    let err409 = null;
    try {
      await paymentApi.createPayment(buildCreatePaymentBody('ord-conflict', 'COD'), k1.key);
    } catch (e) {
      err409 = e;
    }
    assert.strictEqual(getOrderErrorStatusCode(err409), 409);

    // Expired VNPay attempt lookup must keep VNPAY method & allow retry
    const expiredVnpayLookup = await paymentApi.getPaymentByOrderId('ord-vnp-expired');
    assert.strictEqual(expiredVnpayLookup.status, 'EXPIRED');
    assert.strictEqual(expiredVnpayLookup.paymentUrl, null);
    assert.strictEqual(resolvePaymentMethod(expiredVnpayLookup), 'VNPAY');
    assert.strictEqual(canRetryPayment(expiredVnpayLookup, false), true);
    console.log('  ✅ VNPay URL, expired retry lookup, 501, and 409 handling passed!\n');

    // 6. confirmCod API method
    console.log('👉 [6/9] Testing confirmCod API Method...');
    const confirmed = await paymentApi.confirmCod('pay-cod-1');
    assert.strictEqual(confirmed.status, 'SUCCESS');
    assert.strictEqual(shouldPollPayment(confirmed.status), false);
    console.log('  ✅ confirmCod API method passed!\n');
  } finally {
    mockServer.close();
  }

  // ----------------------------------------------------
  // Test 7: VNPay Return orderId Extraction & Session Storage Fallback
  // ----------------------------------------------------
  console.log('👉 [7/9] Testing VNPay orderId Extraction & Session Storage Fallback...');
  const sessionMap = new Map();
  const mockSessionStorage = {
    getItem: (k) => sessionMap.get(k) ?? null,
    setItem: (k, v) => sessionMap.set(k, String(v)),
    removeItem: (k) => sessionMap.delete(k),
  };

  const uuidA = '11111111-1111-4111-8111-111111111111';
  const uuidB = '22222222-2222-4222-8222-222222222222';
  const uuidC = '33333333-3333-4333-8333-333333333333';

  saveVnpayPendingOrderId(uuidC, mockSessionStorage);
  assert.strictEqual(sessionMap.get(VNPAY_PENDING_ORDER_STORAGE_KEY), uuidC);
  assert.strictEqual(getVnpayPendingOrderId(mockSessionStorage), uuidC);

  // 1) Explicit orderId query wins
  assert.strictEqual(
    extractOrderIdFromVnpayQuery(
      new URLSearchParams({
        orderId: uuidA,
        vnp_OrderInfo: `Thanh toan don hang ${uuidB}`,
      }),
      mockSessionStorage
    ),
    uuidA
  );

  // 2) Embedded UUID inside vnp_OrderInfo ("Thanh toan don hang <uuid>")
  assert.strictEqual(
    extractOrderIdFromVnpayQuery(
      new URLSearchParams({
        vnp_OrderInfo: `Thanh toan don hang ${uuidB}`,
        vnp_ResponseCode: '00',
      }),
      mockSessionStorage
    ),
    uuidB
  );

  // 3) Invalid orderId falls back to vnp_OrderInfo, then sessionStorage
  assert.strictEqual(
    extractOrderIdFromVnpayQuery(
      new URLSearchParams({ orderId: 'not-a-uuid', vnp_ResponseCode: '00' }),
      mockSessionStorage
    ),
    uuidC
  );

  clearVnpayPendingOrderId(mockSessionStorage);
  assert.strictEqual(getVnpayPendingOrderId(mockSessionStorage), undefined);

  // extractVnpayQueryParams filters only vnp_* keys
  const filteredVnp = extractVnpayQueryParams(
    new URLSearchParams({
      vnp_ResponseCode: '00',
      vnp_TxnRef: 'ref123',
      vnp_SecureHash: 'hash999',
      extra: 'ignore-me',
    })
  );
  assert.deepStrictEqual(filteredVnp, {
    vnp_ResponseCode: '00',
    vnp_TxnRef: 'ref123',
    vnp_SecureHash: 'hash999',
  });
  console.log('  ✅ VNPay orderId extraction & session fallback passed!\n');

  // ----------------------------------------------------
  // Test 8: VNPay Return Classification & Order Poll Stop Rules
  // ----------------------------------------------------
  console.log('👉 [8/9] Testing VNPay Return Classification & Order Poll Rules...');
  assert.strictEqual(
    classifyVnpayReturnResponse({ RspCode: '00', Message: 'Payment verified' }).kind,
    'verified_signature'
  );
  assert.strictEqual(
    classifyVnpayReturnResponse({ RspCode: '97', Message: 'Invalid checksum' }).kind,
    'invalid_signature'
  );
  assert.strictEqual(
    classifyVnpayReturnResponse({ RspCode: '99', Message: 'VNPay is not configured' }).kind,
    'not_configured'
  );
  const cancelledClass = classifyVnpayReturnResponse({ RspCode: '24', Message: 'Payment failed' });
  assert.strictEqual(cancelledClass.kind, 'failed');
  assert.strictEqual(cancelledClass.rspCode, '24');
  assert.ok(cancelledClass.message.includes('hủy'));

  assert.strictEqual(isOrderSettledStatus('PAID'), true);
  assert.strictEqual(isOrderSettledStatus('COMPLETED'), true);
  assert.strictEqual(isOrderSettledStatus('PENDING_PAYMENT'), false);

  assert.strictEqual(
    shouldContinueReturnOrderPoll({
      isSignatureVerified: true,
      orderStatus: 'PENDING_PAYMENT',
      pollCount: 0,
      maxPolls: 10,
    }),
    true
  );
  assert.strictEqual(
    shouldContinueReturnOrderPoll({
      isSignatureVerified: true,
      orderStatus: 'PENDING_PAYMENT',
      pollCount: 10,
      maxPolls: 10,
    }),
    false,
    'Polling must stop after 10 attempts'
  );
  assert.strictEqual(
    shouldContinueReturnOrderPoll({
      isSignatureVerified: true,
      orderStatus: 'PAID',
      pollCount: 1,
      maxPolls: 10,
    }),
    false,
    'Polling must stop once order is PAID'
  );
  assert.strictEqual(
    shouldContinueReturnOrderPoll({
      isSignatureVerified: false,
      orderStatus: 'PENDING_PAYMENT',
      pollCount: 0,
      maxPolls: 10,
    }),
    false
  );
  console.log('  ✅ VNPay return classification & poll rules passed!\n');

  // ----------------------------------------------------
  // Test 9: paymentApi.verifyVnpayReturn & Read-Only Order Guarantee
  // ----------------------------------------------------
  console.log('👉 [9/9] Testing paymentApi.verifyVnpayReturn (00 / 97 / 99 / 24 & Read-Only Order)...');
  let orderStatusOnServer = 'PENDING_PAYMENT';

  const vnpayReturnServer = http.createServer((req, res) => {
    const reqUrl = new URL(req.url, `http://${req.headers.host}`);
    res.setHeader('Content-Type', 'application/json');

    if (reqUrl.pathname === '/api/payments/vnpay/return' && req.method === 'GET') {
      const code = reqUrl.searchParams.get('vnp_ResponseCode');
      const hash = reqUrl.searchParams.get('vnp_SecureHash');

      if (hash === 'bad-hash') {
        res.writeHead(200);
        res.end(JSON.stringify({ RspCode: '97', Message: 'Invalid checksum' }));
        return;
      }
      if (hash === 'no-config') {
        res.writeHead(200);
        res.end(JSON.stringify({ RspCode: '99', Message: 'VNPay is not configured' }));
        return;
      }
      if (code === '00') {
        res.writeHead(200);
        res.end(JSON.stringify({ RspCode: '00', Message: 'Payment verified' }));
        return;
      }
      res.writeHead(200);
      res.end(JSON.stringify({ RspCode: code || '99', Message: 'Payment failed' }));
      return;
    }

    if (reqUrl.pathname === `/api/orders/${uuidB}` && req.method === 'GET') {
      res.writeHead(200);
      res.end(
        JSON.stringify({
          id: uuidB,
          auctionId: uuidA,
          productId: uuidC,
          buyerId: 'buyer-1',
          sellerId: 'seller-1',
          totalAmount: '5000000',
          currency: 'VND',
          status: orderStatusOnServer,
          productTitle: 'Đồng hồ cơ',
          productThumbnail: null,
        })
      );
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found', requestId: 'r404' }));
  });

  await new Promise((resolve) => vnpayReturnServer.listen(0, '127.0.0.1', resolve));

  try {
    const port = vnpayReturnServer.address().port;
    const { apiClient } = await import('../src/api/client.ts');
    const { paymentApi } = await import('../src/api/payment.api.ts');
    const { orderApi } = await import('../src/api/order.api.ts');
    apiClient.defaults.baseURL = `http://127.0.0.1:${port}`;

    const res00 = await paymentApi.verifyVnpayReturn({
      vnp_ResponseCode: '00',
      vnp_OrderInfo: `Thanh toan don hang ${uuidB}`,
      vnp_SecureHash: 'valid-hash',
    });
    assert.deepStrictEqual(res00, { RspCode: '00', Message: 'Payment verified' });

    // Confirm Return endpoint NEVER mutates order status to PAID without IPN
    const orderAfterReturn = await orderApi.getOrder(uuidB);
    assert.strictEqual(
      orderAfterReturn.status,
      'PENDING_PAYMENT',
      'Return URL alone MUST NOT mark order PAID before IPN'
    );

    const res97 = await paymentApi.verifyVnpayReturn({
      vnp_ResponseCode: '00',
      vnp_SecureHash: 'bad-hash',
    });
    assert.strictEqual(res97.RspCode, '97');

    const res99 = await paymentApi.verifyVnpayReturn({
      vnp_ResponseCode: '00',
      vnp_SecureHash: 'no-config',
    });
    assert.strictEqual(res99.RspCode, '99');

    const res24 = await paymentApi.verifyVnpayReturn({
      vnp_ResponseCode: '24',
      vnp_SecureHash: 'valid-hash',
    });
    assert.strictEqual(res24.RspCode, '24');

    console.log('  ✅ paymentApi.verifyVnpayReturn & read-only order check passed!\n');
  } finally {
    vnpayReturnServer.close();
  }

  // ----------------------------------------------------
  // Test 10: Admin COD Payment List Endpoint (GET /api/admin/payments/cod)
  // ----------------------------------------------------
  console.log('👉 [10/10] Testing Admin COD Payments List API Client...');
  let capturedAdminCodUrl = '';
  const adminCodServer = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url?.startsWith('/api/admin/payments/cod') && req.method === 'GET') {
      capturedAdminCodUrl = req.url;
      res.writeHead(200);
      res.end(
        JSON.stringify({
          items: [
            {
              id: uuidA,
              orderId: uuidB,
              userId: uuidC,
              amount: '1500000',
              currency: 'VND',
              status: 'PENDING',
              paymentMethod: 'COD',
              expiresAt: '2026-12-25T10:00:00.000Z',
              paidAt: null,
              createdAt: '2026-12-18T10:00:00.000Z',
            },
          ],
          page: 1,
          pageSize: 15,
          total: 1,
        })
      );
      return;
    }
    res.writeHead(404);
    res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found', requestId: 'r404' }));
  });

  await new Promise((resolve) => adminCodServer.listen(0, '127.0.0.1', resolve));

  try {
    const port = adminCodServer.address().port;
    const { apiClient } = await import('../src/api/client.ts');
    const { adminApi } = await import('../src/api/admin.api.ts');
    apiClient.defaults.baseURL = `http://127.0.0.1:${port}`;

    const codPage = await adminApi.getCodPayments({
      page: 1,
      pageSize: 15,
      status: 'PENDING',
      search: uuidB,
    });
    assert.strictEqual(codPage.total, 1);
    assert.strictEqual(codPage.items[0].orderId, uuidB);
    assert.strictEqual(codPage.items[0].status, 'PENDING');
    assert.ok(capturedAdminCodUrl.includes('status=PENDING'));
    assert.ok(capturedAdminCodUrl.includes(`search=${uuidB}`));
    console.log('  ✅ adminApi.getCodPayments verified!\n');
  } finally {
    adminCodServer.close();
  }

  console.log('====================================================');
  console.log('🎉 ALL PAYMENT MODULE TESTS PASSED SUCCESSFULLY!');
  console.log('====================================================');
}

testPaymentModule().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});

