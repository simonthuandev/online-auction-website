import http from 'node:http';
import assert from 'node:assert';

// Polyfill localStorage for Node.js test environment
const memoryStorage = new Map();
globalThis.localStorage = {
  getItem: (key) => memoryStorage.get(key) || null,
  setItem: (key, val) => memoryStorage.set(key, String(val)),
  removeItem: (key) => memoryStorage.delete(key),
  clear: () => memoryStorage.clear(),
};

async function testAll() {
  console.log('====================================================');
  console.log('🧪 RUNNING COMPREHENSIVE PLATFORM VERIFICATION TEST');
  console.log('====================================================\n');

  // ----------------------------------------------------
  // Test 1: Money Utilities (src/lib/money.ts)
  // ----------------------------------------------------
  console.log('👉 [1/7] Testing Money Utilities (BigInt VND)...');
  const { formatVnd, compareVnd, addVnd, subtractVnd, multiplyVnd, isValidVnd, isPositiveVnd } =
    await import('../src/lib/money.ts');

  assert.strictEqual(formatVnd('1500000'), '1.500.000 ₫');
  assert.strictEqual(formatVnd(1500000), '1.500.000 ₫');
  assert.strictEqual(formatVnd(1500000n), '1.500.000 ₫');
  assert.strictEqual(formatVnd('9999999999999999'), '9.999.999.999.999.999 ₫');

  assert.strictEqual(compareVnd('1500000', '2000000'), -1);
  assert.strictEqual(compareVnd('2000000', '1500000'), 1);
  assert.strictEqual(compareVnd('1000', '1000'), 0);

  assert.strictEqual(addVnd('1500000', '500000'), '2000000');
  assert.strictEqual(subtractVnd('2000000', '500000'), '1500000');
  assert.strictEqual(multiplyVnd('50000', 3), '150000');

  assert.strictEqual(isValidVnd('1500000'), true);
  assert.strictEqual(isValidVnd('0'), true);
  assert.strictEqual(isValidVnd('abc'), false);
  assert.strictEqual(isValidVnd('-100'), false);
  assert.strictEqual(isValidVnd('0123'), false); // leading zero invalid per regex

  assert.strictEqual(isPositiveVnd('1500000'), true);
  assert.strictEqual(isPositiveVnd('0'), false);
  console.log('  ✅ Money utilities tests passed!\n');

  // ----------------------------------------------------
  // Test 2: Time Utilities (src/lib/time.ts)
  // ----------------------------------------------------
  console.log('👉 [2/7] Testing Time Utilities (UTC <-> GMT+7)...');
  const { toUtcIso, formatLocalTime, getRemainingMs, formatCountdown, isPast, isFuture } =
    await import('../src/lib/time.ts');

  const now = new Date();
  const utcIso = toUtcIso(now);
  assert.ok(utcIso.endsWith('Z'), 'UTC ISO must end with Z');

  const localFormatted = formatLocalTime('2026-11-21T03:00:00.000Z');
  assert.ok(localFormatted.includes('10:00:00'), '03:00:00 UTC should be 10:00:00 in GMT+7');

  const futureMs = Date.now() + 90000; // 90 seconds in future
  const remaining = getRemainingMs(new Date(futureMs));
  assert.ok(remaining > 80000 && remaining <= 90000);

  const countdown = formatCountdown(90000);
  assert.strictEqual(countdown.formatted, '00:01:30');
  assert.strictEqual(countdown.minutes, 1);
  assert.strictEqual(countdown.seconds, 30);

  const dayCountdown = formatCountdown(100000000);
  assert.ok(dayCountdown.days >= 1);
  assert.ok(dayCountdown.formatted.includes('d '));

  assert.strictEqual(isPast(new Date(Date.now() - 10000)), true);
  assert.strictEqual(isFuture(new Date(Date.now() + 10000)), true);
  console.log('  ✅ Time utilities tests passed!\n');

  // ----------------------------------------------------
  // Test 3: Idempotency Key (src/lib/idempotency.ts)
  // ----------------------------------------------------
  console.log('👉 [3/7] Testing Idempotency Key (UUID v4)...');
  const { generateIdempotencyKey } = await import('../src/lib/idempotency.ts');

  const uuid1 = generateIdempotencyKey();
  const uuid2 = generateIdempotencyKey();
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  assert.ok(uuidRegex.test(uuid1), `UUID1 format valid: ${uuid1}`);
  assert.ok(uuidRegex.test(uuid2), `UUID2 format valid: ${uuid2}`);
  assert.notStrictEqual(uuid1, uuid2, 'Consecutive UUIDs must be unique');
  console.log('  ✅ Idempotency key tests passed!\n');

  // ----------------------------------------------------
  // Test 4: Socket Singletons, Dynamic Auth & Reconnect Recovery
  // ----------------------------------------------------
  console.log('👉 [4/7] Testing Socket Singletons, Dynamic Auth & Reconnect Recovery...');
  const {
    getAuctionSocket,
    getNotifSocket,
    connectAuctionSocket,
    updateSocketAuthToken,
    disconnectSockets,
    SOCKET_AUCTION_URL,
    SOCKET_NOTIF_URL,
  } = await import('../src/lib/socket.ts');
  const { tokenStorage: sockTokenStorage } = await import('../src/lib/tokenStorage.ts');

  assert.strictEqual(SOCKET_AUCTION_URL, 'http://localhost:3003/auctions');
  assert.strictEqual(SOCKET_NOTIF_URL, 'http://localhost:3006/notifications');

  const sockA1 = getAuctionSocket();
  const sockA2 = getAuctionSocket();
  assert.strictEqual(sockA1, sockA2, 'getAuctionSocket must return singleton');

  const sockN1 = getNotifSocket();
  const sockN2 = getNotifSocket();
  assert.strictEqual(sockN1, sockN2, 'getNotifSocket must return singleton');

  // Dynamic auth callback must always read latest token from tokenStorage
  assert.strictEqual(typeof sockA1.auth, 'function', 'auctionSocket.auth must be dynamic callback');
  sockTokenStorage.setTokens({ accessToken: 'dynamic-tok-1', refreshToken: 'rt-1' });
  const authPayload1 = await new Promise((resolve) => sockA1.auth(resolve));
  assert.deepStrictEqual(authPayload1, { token: 'dynamic-tok-1' });

  // Verify updateSocketAuthToken recovers a disconnected-but-desired auctionSocket
  let auctionConnectCalls = 0;
  const origAuctionConnect = sockA1.connect.bind(sockA1);
  sockA1.connect = () => {
    auctionConnectCalls++;
    return sockA1;
  };
  const origNotifConnect = sockN1.connect.bind(sockN1);
  sockN1.connect = () => sockN1;
  try {
    connectAuctionSocket('dynamic-tok-1');
    assert.strictEqual(auctionConnectCalls, 1, 'connectAuctionSocket must initiate connection');
    sockTokenStorage.setTokens({ accessToken: 'dynamic-tok-2', refreshToken: 'rt-2' });
    updateSocketAuthToken('dynamic-tok-2');
    assert.strictEqual(
      auctionConnectCalls,
      2,
      'updateSocketAuthToken must reconnect auctionSocket even when disconnected'
    );
    const authPayload2 = await new Promise((resolve) => sockA1.auth(resolve));
    assert.deepStrictEqual(authPayload2, { token: 'dynamic-tok-2' });
    disconnectSockets();
    sockTokenStorage.clear();
  } finally {
    sockA1.connect = origAuctionConnect;
    sockN1.connect = origNotifConnect;
  }
  console.log('  ✅ Socket singletons, dynamic auth & recovery tests passed!\n');

  // ----------------------------------------------------
  // Test 5: Single-Flight Refresh Token Mutex (src/api/client.ts)
  // ----------------------------------------------------
  console.log('👉 [5/7] Testing Single-Flight Refresh Token Mutex with concurrent 401s...');
  let refreshCalls = 0;
  let serverRequestsWithExpired = 0;
  let serverRequestsWithNew = 0;

  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');

      if (req.url === '/api/auth/refresh' && req.method === 'POST') {
        refreshCalls++;
        setTimeout(() => {
          res.writeHead(200);
          res.end(JSON.stringify({
            accessToken: 'token-after-refresh',
            refreshToken: 'token-refresh-new',
          }));
        }, 40);
        return;
      }

      if (req.url?.startsWith('/api/auction-bid')) {
        const auth = req.headers['authorization'];
        if (auth === 'Bearer token-after-refresh') {
          serverRequestsWithNew++;
          res.writeHead(200);
          res.end(JSON.stringify({ ok: true, url: req.url }));
        } else {
          serverRequestsWithExpired++;
          res.writeHead(401);
          res.end(JSON.stringify({ code: 'UNAUTHORIZED', message: 'Token expired' }));
        }
        return;
      }

      res.writeHead(404);
      res.end(JSON.stringify({ code: 'NOT_FOUND' }));
    });
  });

  await new Promise((resolve) => server.listen(9877, resolve));

  try {
    const { apiClient, refreshAccessToken, setAuthCallbacks } = await import('../src/api/client.ts');
    const { tokenStorage } = await import('../src/lib/tokenStorage.ts');

    apiClient.defaults.baseURL = 'http://localhost:9877';

    let callbackRefreshedToken = '';
    setAuthCallbacks({
      onTokenRefreshed: (tok) => { callbackRefreshedToken = tok; },
    });

    tokenStorage.setTokens({
      accessToken: 'stale-token',
      refreshToken: 'valid-refresh-token',
    });

    // Fire 3 simultaneous API requests + 1 direct socket refresh call
    const [res1, res2, res3, directRefreshed] = await Promise.all([
      apiClient.get('/api/auction-bid/1'),
      apiClient.get('/api/auction-bid/2'),
      apiClient.get('/api/auction-bid/3'),
      refreshAccessToken({ notifyOnFailure: false }),
    ]);

    assert.strictEqual(refreshCalls, 1, 'Single-flight mutex must issue EXACTLY ONE refresh call across Axios and Socket');
    assert.strictEqual(directRefreshed, 'token-after-refresh');
    assert.strictEqual(serverRequestsWithExpired, 3, 'All 3 requests initially faced 401');
    assert.strictEqual(serverRequestsWithNew, 3, 'All 3 requests replayed with new token');

    assert.strictEqual(res1.data.ok, true);
    assert.strictEqual(res2.data.ok, true);
    assert.strictEqual(res3.data.ok, true);

    assert.strictEqual(tokenStorage.getAccessToken(), 'token-after-refresh');
    assert.strictEqual(callbackRefreshedToken, 'token-after-refresh');

    console.log('  ✅ Single-flight refresh token mutex test passed!\n');
  } finally {
    server.close();
  }

  // ----------------------------------------------------
  // Test 6: normalizeError (Empty-body 401/403 & ERR_NETWORK)
  // ----------------------------------------------------
  console.log('👉 [6/7] Testing normalizeError for empty-body 401/403 and ERR_NETWORK...');
  const emptyBodyServer = http.createServer((req, res) => {
    if (req.url === '/api/auth/logout' && req.method === 'POST') {
      res.writeHead(401);
      res.end('');
      return;
    }
    if (req.url === '/api/forbidden-empty') {
      res.writeHead(403);
      res.end('');
      return;
    }
    res.writeHead(404);
    res.end('');
  });

  await new Promise((resolve) => emptyBodyServer.listen(9888, '127.0.0.1', resolve));

  try {
    const { apiClient, ApiError } = await import('../src/api/client.ts');
    apiClient.defaults.baseURL = 'http://127.0.0.1:9888';

    // 6.1 Empty-body 401 from gateway (e.g. logout call)
    let err401 = null;
    try {
      await apiClient.post('/api/auth/logout', { refreshToken: 'x' });
    } catch (e) {
      err401 = e;
    }
    assert.ok(err401 instanceof ApiError, '401 empty body must reject with ApiError');
    assert.strictEqual(err401.statusCode, 401);
    assert.strictEqual(err401.code, 'UNAUTHORIZED');
    assert.strictEqual(err401.message, 'Phiên đăng nhập hết hạn');

    // 6.2 Empty-body 403 from gateway
    let err403 = null;
    try {
      await apiClient.get('/api/forbidden-empty');
    } catch (e) {
      err403 = e;
    }
    assert.ok(err403 instanceof ApiError, '403 empty body must reject with ApiError');
    assert.strictEqual(err403.statusCode, 403);
    assert.strictEqual(err403.code, 'FORBIDDEN');
    assert.strictEqual(err403.message, 'Bạn không có quyền thực hiện thao tác này');

    // 6.3 Network error against closed port
    apiClient.defaults.baseURL = 'http://127.0.0.1:9889';
    let errNetwork = null;
    try {
      await apiClient.get('/api/categories');
    } catch (e) {
      errNetwork = e;
    }
    assert.ok(errNetwork instanceof ApiError, 'Network error must reject with ApiError');
    assert.strictEqual(errNetwork.statusCode, undefined);
    assert.ok(
      errNetwork.message.includes('Không thể kết nối đến máy chủ'),
      `Expected Vietnamese network error message, got: ${errNetwork.message}`
    );

    console.log('  ✅ normalizeError tests passed!\n');
  } finally {
    emptyBodyServer.close();
  }

  // ----------------------------------------------------
  // Test 7: Public Auth 401 Bypass & 501 Fallback
  // ----------------------------------------------------
  console.log('👉 [7/7] Testing public auth 401 bypass & 501 FEATURE_NOT_IMPLEMENTED fallback...');
  let authBypassRefreshCalls = 0;

  const authAnd501Server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');

      if (req.url === '/api/auth/refresh' && req.method === 'POST') {
        authBypassRefreshCalls++;
        res.writeHead(200);
        res.end(JSON.stringify({ accessToken: 'unexpected-refresh', refreshToken: 'unexpected-rt' }));
        return;
      }

      if (req.url === '/api/auth/login' && req.method === 'POST') {
        res.writeHead(401);
        res.end(JSON.stringify({
          code: 'UNAUTHORIZED',
          message: 'This account uses Google Sign-In. Please continue with Google.',
          requestId: 'req-login-401',
        }));
        return;
      }

      if (req.url === '/api/auth/register' && req.method === 'POST') {
        res.writeHead(401);
        res.end(JSON.stringify({
          code: 'UNAUTHORIZED',
          message: 'Registration auth error',
          requestId: 'req-reg-401',
        }));
        return;
      }

      if (req.url === '/api/auth/google' && req.method === 'POST') {
        res.writeHead(401);
        res.end(JSON.stringify({
          code: 'UNAUTHORIZED',
          message: 'Invalid or expired Google authorization code',
          requestId: 'req-google-401',
        }));
        return;
      }

      if (req.url?.startsWith('/api/auth/google/url') && req.method === 'GET') {
        res.writeHead(501);
        res.end('');
        return;
      }

      if (req.url === '/api/uploads/cloudinary-signature' && req.method === 'POST') {
        res.writeHead(501);
        res.end(JSON.stringify({
          code: 'FEATURE_NOT_IMPLEMENTED',
          message: 'Cloudinary is not configured',
          requestId: 'req-501',
        }));
        return;
      }

      res.writeHead(404);
      res.end('');
    });
  });

  await new Promise((resolve) => authAnd501Server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = authAnd501Server.address();
    const { apiClient, ApiError, setAuthCallbacks } = await import('../src/api/client.ts');
    const { tokenStorage } = await import('../src/lib/tokenStorage.ts');
    apiClient.defaults.baseURL = `http://127.0.0.1:${addr.port}`;

    let authFailureCalls = 0;
    setAuthCallbacks({
      onAuthFailure: () => {
        authFailureCalls++;
      },
    });

    const authCases = [
      {
        label: 'login',
        call: () => apiClient.post('/api/auth/login', { email: 'a@b.com', password: 'secret' }),
        expectedMessage: 'This account uses Google Sign-In. Please continue with Google.',
      },
      {
        label: 'register',
        call: () => apiClient.post('/api/auth/register', { email: 'a@b.com', password: 'secret', name: 'A' }),
        expectedMessage: 'Registration auth error',
      },
      {
        label: 'google',
        call: () => apiClient.post('/api/auth/google', { code: 'bad-code', redirectUri: 'http://localhost:5173/auth/google/callback' }),
        expectedMessage: 'Invalid or expired Google authorization code',
      },
    ];

    // Verify both with empty storage and with a seeded refresh token
    for (const hasSeededToken of [false, true]) {
      if (hasSeededToken) {
        tokenStorage.setTokens({
          accessToken: 'existing-access-token',
          refreshToken: 'existing-refresh-token',
        });
      } else {
        tokenStorage.clear();
      }

      for (const testCase of authCases) {
        let caught = null;
        try {
          await testCase.call();
        } catch (err) {
          caught = err;
        }
        assert.ok(caught instanceof ApiError, `${testCase.label} 401 must reject with ApiError`);
        assert.strictEqual(caught.statusCode, 401, `${testCase.label} must preserve statusCode 401`);
        assert.strictEqual(
          caught.message,
          testCase.expectedMessage,
          `${testCase.label} must preserve backend message (hasSeededToken=${hasSeededToken})`
        );
      }
    }

    assert.strictEqual(authBypassRefreshCalls, 0, 'Public auth 401s must NEVER trigger /api/auth/refresh');
    assert.strictEqual(authFailureCalls, 0, 'Public auth 401s must NEVER trigger onAuthFailure');

    // Empty-body 501 fallback
    let err501Empty = null;
    try {
      await apiClient.get('/api/auth/google/url');
    } catch (err) {
      err501Empty = err;
    }
    assert.ok(err501Empty instanceof ApiError, '501 empty body must reject with ApiError');
    assert.strictEqual(err501Empty.statusCode, 501);
    assert.strictEqual(err501Empty.code, 'FEATURE_NOT_IMPLEMENTED');
    assert.strictEqual(err501Empty.message, 'Tính năng này chưa được cấu hình trên máy chủ.');

    // JSON-body 501 preserves backend message
    let err501Json = null;
    try {
      await apiClient.post('/api/uploads/cloudinary-signature', { purpose: 'avatar' });
    } catch (err) {
      err501Json = err;
    }
    assert.ok(err501Json instanceof ApiError, '501 JSON body must reject with ApiError');
    assert.strictEqual(err501Json.statusCode, 501);
    assert.strictEqual(err501Json.code, 'FEATURE_NOT_IMPLEMENTED');
    assert.strictEqual(err501Json.message, 'Cloudinary is not configured');

    tokenStorage.clear();
    console.log('  ✅ Public auth 401 bypass & 501 fallback tests passed!\n');
  } finally {
    authAnd501Server.close();
  }

  console.log('====================================================');
  console.log('🎉 ALL ACCEPTANCE TESTS PASSED SUCCESSFULLY!');
  console.log('====================================================');
}

testAll().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
