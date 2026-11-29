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
    buildCreatePaymentBody,
    getPaymentStatusMeta,
  } = await import('../src/features/payments/utils/paymentHelpers.ts');

  const { getOrderErrorStatusCode } = await import(
    '../src/features/orders/utils/orderHelpers.ts'
  );

  // ----------------------------------------------------
  // Test 1: Feature Flag VITE_ENABLE_VNPAY & Safe Redirect URL
  // ----------------------------------------------------
  console.log('👉 [1/6] Testing VITE_ENABLE_VNPAY Flag & Safe Redirect URL...');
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
  console.log('👉 [2/6] Testing Idempotency-Key Persistence & Rotation...');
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
  console.log('👉 [3/6] Testing Strict Request Body & Polling Rules...');
  const body = buildCreatePaymentBody('  ord-123  ', 'COD');
  assert.deepStrictEqual(body, { orderId: 'ord-123', paymentMethod: 'COD' });
  assert.strictEqual('amount' in body, false, 'POST body must NEVER contain amount');

  assert.strictEqual(shouldPollPayment('PENDING'), true, 'Must poll while PENDING');
  assert.strictEqual(shouldPollPayment('SUCCESS'), false, 'Must stop polling on SUCCESS');
  assert.strictEqual(shouldPollPayment('FAILED'), false, 'Must stop polling on FAILED');
  assert.strictEqual(shouldPollPayment('EXPIRED'), false, 'Must stop polling on EXPIRED');

  assert.strictEqual(getPaymentStatusMeta('PENDING').label, 'Đang chờ xác nhận');
  assert.strictEqual(getPaymentStatusMeta('SUCCESS').label, 'Thanh toán thành công');
  console.log('  ✅ Strict body & polling rules passed!\n');

  // ----------------------------------------------------
  // Test 4, 5, 6: API Integration (404 -> create COD -> reload PENDING -> 409 -> 501 -> confirmCod)
  // ----------------------------------------------------
  console.log('👉 [4/6] Testing Payment API: 404 Initial State, POST COD (Idempotency-Key), & Reload...');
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
    console.log('👉 [5/6] Testing VNPay Redirect URL, 501, and 409 Conflict...');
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
    console.log('  ✅ VNPay URL, 501, and 409 handling passed!\n');

    // 6. confirmCod API method
    console.log('👉 [6/6] Testing confirmCod API Method...');
    const confirmed = await paymentApi.confirmCod('pay-cod-1');
    assert.strictEqual(confirmed.status, 'SUCCESS');
    assert.strictEqual(shouldPollPayment(confirmed.status), false);
    console.log('  ✅ confirmCod API method passed!\n');
  } finally {
    mockServer.close();
  }

  console.log('====================================================');
  console.log('🎉 ALL PAYMENT MODULE TESTS PASSED SUCCESSFULLY!');
  console.log('====================================================');
}

testPaymentModule().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});

