import http from 'node:http';
import assert from 'node:assert';

// Polyfill localStorage and window for Node.js test environment
const memoryStorage = new Map();
globalThis.localStorage = {
  getItem: (key) => memoryStorage.get(key) || null,
  setItem: (key, val) => memoryStorage.set(key, String(val)),
  removeItem: (key) => memoryStorage.delete(key),
  clear: () => memoryStorage.clear(),
};

globalThis.window = {
  location: {
    origin: 'http://localhost:5173',
    replace: () => {},
  },
};

async function testAuth() {
  console.log('====================================================');
  console.log('🧪 RUNNING AUTH & PROFILE TEST SUITE [WEB-AUTH-01]');
  console.log('====================================================\n');

  // ----------------------------------------------------
  // Test 1: Redirect Validation & Safe URL helper
  // ----------------------------------------------------
  console.log('👉 [1/8] Testing Redirect Validation (Anti-Open-Redirect)...');
  const { getSafeRedirectUrl } = await import('../src/lib/redirect.ts');

  // Valid internal relative routes
  assert.strictEqual(getSafeRedirectUrl('/auctions/123'), '/auctions/123');
  assert.strictEqual(getSafeRedirectUrl('/profile?tab=security'), '/profile?tab=security');
  assert.strictEqual(getSafeRedirectUrl('/products?category=electronics&page=2'), '/products?category=electronics&page=2');
  assert.strictEqual(getSafeRedirectUrl('/seller/products/new'), '/seller/products/new');

  // Malicious open redirect attempts (must fallback to default '/')
  assert.strictEqual(getSafeRedirectUrl('//evil.com'), '/', 'Should block protocol-relative URL //evil.com');
  assert.strictEqual(getSafeRedirectUrl('//google.com/phishing'), '/', 'Should block //google.com');
  assert.strictEqual(getSafeRedirectUrl('https://malicious-site.com'), '/', 'Should block absolute https URL');
  assert.strictEqual(getSafeRedirectUrl('http://attacker.com/login'), '/', 'Should block absolute http URL');
  assert.strictEqual(getSafeRedirectUrl('javascript:alert(1)'), '/', 'Should block javascript scheme');
  assert.strictEqual(getSafeRedirectUrl('/\\evil.com'), '/', 'Should block backslash injection');
  assert.strictEqual(getSafeRedirectUrl('/login'), '/', 'Should prevent redirect loop to /login');
  assert.strictEqual(getSafeRedirectUrl('/register'), '/', 'Should prevent redirect loop to /register');
  assert.strictEqual(getSafeRedirectUrl(null), '/', 'Should fallback on null');
  assert.strictEqual(getSafeRedirectUrl(undefined), '/', 'Should fallback on undefined');
  assert.strictEqual(getSafeRedirectUrl('   '), '/', 'Should fallback on whitespace');

  // Custom fallback
  assert.strictEqual(getSafeRedirectUrl('https://evil.com', '/home'), '/home');
  console.log('  ✅ Redirect validation tests passed!\n');

  // ----------------------------------------------------
  // Test 2: Form Validation Rules (Client-side contract alignment)
  // ----------------------------------------------------
  console.log('👉 [2/8] Testing Form Validation Rules & Constraints...');

  const emailRegex = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
  assert.strictEqual(emailRegex.test('user@example.com'), true);
  assert.strictEqual(emailRegex.test('admin@auction.vn'), true);
  assert.strictEqual(emailRegex.test('invalid-email'), false);
  assert.strictEqual(emailRegex.test('missing-domain@'), false);
  assert.strictEqual(emailRegex.test('@missing-user.com'), false);

  // Name length validation (1-100 after trim)
  const validateName = (name) => {
    const trimmed = (name || '').trim();
    if (!trimmed) return 'Họ và tên không được để trống';
    if (trimmed.length > 100) return 'Họ và tên tối đa 100 ký tự';
    return true;
  };
  assert.strictEqual(validateName('Nguyen Van A'), true);
  assert.strictEqual(validateName('   '), 'Họ và tên không được để trống');
  assert.strictEqual(validateName(''), 'Họ và tên không được để trống');
  assert.strictEqual(validateName('A'.repeat(101)), 'Họ và tên tối đa 100 ký tự');
  assert.strictEqual(validateName('A'.repeat(100)), true);

  // Password constraints (Register: 8-72 chars, Login: 1-72 chars)
  const validateRegisterPassword = (pw) => {
    if (!pw || pw.length < 8) return 'Tối thiểu 8 ký tự';
    if (pw.length > 72) return 'Tối đa 72 ký tự';
    return true;
  };
  assert.strictEqual(validateRegisterPassword('pass1234'), true);
  assert.strictEqual(validateRegisterPassword('1234567'), 'Tối thiểu 8 ký tự');
  assert.strictEqual(validateRegisterPassword('a'.repeat(73)), 'Tối đa 72 ký tự');

  // Avatar URL constraints (null, empty string, or http/https <= 2048)
  const validateAvatarUrl = (url) => {
    if (!url || !url.trim()) return true; // optional/cleared
    const trimmed = url.trim();
    if (trimmed.length > 2048) return 'Độ dài URL tối đa 2048 ký tự';
    if (!/^https?:\/\/.+/i.test(trimmed)) return 'URL phải bắt đầu bằng http:// hoặc https://';
    return true;
  };
  assert.strictEqual(validateAvatarUrl(''), true);
  assert.strictEqual(validateAvatarUrl(null), true);
  assert.strictEqual(validateAvatarUrl('https://example.com/avatar.jpg'), true);
  assert.strictEqual(validateAvatarUrl('http://cdn.site.com/u/1.png'), true);
  assert.strictEqual(validateAvatarUrl('ftp://example.com/avatar.jpg'), 'URL phải bắt đầu bằng http:// hoặc https://');
  assert.strictEqual(validateAvatarUrl('https://' + 'a'.repeat(2050)), 'Độ dài URL tối đa 2048 ký tự');
  console.log('  ✅ Form validation constraints passed!\n');

  // ----------------------------------------------------
  // Test 3: Profile Dirty/Changed Guard (Prevents Empty 400 Requests)
  // ----------------------------------------------------
  console.log('👉 [3/8] Testing Profile Unchanged Guard (Lock Save Button)...');

  const checkIsSaveDisabled = (user, watchedName, watchedAvatarUrl, isSubmitting = false) => {
    const trimmedName = (watchedName || '').trim();
    const normalizedAvatar = (watchedAvatarUrl || '').trim() || null;
    const originalAvatar = user?.avatarUrl || null;

    const isNameChanged = trimmedName !== (user?.name ?? '');
    const isAvatarChanged = normalizedAvatar !== originalAvatar;
    const isFormChanged = isNameChanged || isAvatarChanged;

    const isValidAvatarUrl =
      !normalizedAvatar ||
      (/^https?:\/\/.+/i.test(normalizedAvatar) && normalizedAvatar.length <= 2048);
    const isValidName = trimmedName.length >= 1 && trimmedName.length <= 100;
    const isFormValid = isValidName && isValidAvatarUrl;

    return !isFormChanged || !isFormValid || isSubmitting;
  };

  const initialUser = {
    id: 'user-1',
    name: 'Phạm Minh Tuấn',
    email: 'tuan@example.com',
    role: 'USER',
    avatarUrl: 'https://example.com/tuan.jpg',
    isActive: true,
  };

  // Case 1: Exactly matches existing profile -> Save button MUST be disabled
  assert.strictEqual(
    checkIsSaveDisabled(initialUser, 'Phạm Minh Tuấn', 'https://example.com/tuan.jpg'),
    true,
    'Save button must be disabled when form is unchanged'
  );

  // Case 2: Matching with whitespace padding -> Unchanged -> Disabled
  assert.strictEqual(
    checkIsSaveDisabled(initialUser, '  Phạm Minh Tuấn  ', '  https://example.com/tuan.jpg  '),
    true,
    'Save button must remain disabled when differences are only whitespace'
  );

  // Case 3: Name changed -> Save enabled
  assert.strictEqual(
    checkIsSaveDisabled(initialUser, 'Phạm Minh Tuấn (Updated)', 'https://example.com/tuan.jpg'),
    false,
    'Save button must be enabled when name changes'
  );

  // Case 4: Avatar changed -> Save enabled
  assert.strictEqual(
    checkIsSaveDisabled(initialUser, 'Phạm Minh Tuấn', 'https://example.com/new-avatar.jpg'),
    false,
    'Save button must be enabled when avatar URL changes'
  );

  // Case 5: User clears avatar (sets to empty) -> Save enabled
  assert.strictEqual(
    checkIsSaveDisabled(initialUser, 'Phạm Minh Tuấn', ''),
    false,
    'Save button must be enabled when clearing avatar URL'
  );

  // Case 6: Form changed but invalid URL -> Disabled
  assert.strictEqual(
    checkIsSaveDisabled(initialUser, 'Phạm Minh Tuấn', 'not-a-valid-url'),
    true,
    'Save button must be disabled if avatar URL is invalid'
  );

  // Case 7: Form changed but empty name -> Disabled
  assert.strictEqual(
    checkIsSaveDisabled(initialUser, '   ', 'https://example.com/tuan.jpg'),
    true,
    'Save button must be disabled if name is whitespace'
  );

  console.log('  ✅ Profile save button lock tests passed!\n');

  // ----------------------------------------------------
  // Test 4: Clean Logout (Sends { refreshToken } & Clears Cache/Sockets/Storage)
  // ----------------------------------------------------
  console.log('👉 [4/8] Testing Clean Logout with API call and storage/cache clearing...');

  let logoutReceivedBody = null;
  let logoutCalls = 0;

  const mockAuthServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');

      if (req.url === '/api/auth/logout' && req.method === 'POST') {
        logoutCalls++;
        logoutReceivedBody = JSON.parse(body || '{}');
        res.writeHead(200);
        res.end(JSON.stringify({ revoked: true }));
        return;
      }

      res.writeHead(404);
      res.end(JSON.stringify({ code: 'NOT_FOUND' }));
    });
  });

  await new Promise((resolve) => mockAuthServer.listen(9878, resolve));

  try {
    const { apiClient } = await import('../src/api/client.ts');
    const { tokenStorage } = await import('../src/lib/tokenStorage.ts');
    const { store } = await import('../src/store/index.ts');
    const { setCredentials } = await import('../src/store/authSlice.ts');
    const { queryClient } = await import('../src/lib/queryClient.ts');
    const { performLogout } = await import('../src/features/auth/services/performLogout.ts');

    apiClient.defaults.baseURL = 'http://127.0.0.1:9878';

    // Seed state
    tokenStorage.setTokens({
      accessToken: 'sample-access-token-123',
      refreshToken: 'sample-refresh-token-456',
    });
    tokenStorage.setUser(initialUser);

    store.dispatch(
      setCredentials({
        user: initialUser,
        accessToken: 'sample-access-token-123',
        refreshToken: 'sample-refresh-token-456',
      })
    );

    queryClient.setQueryData(['auth', 'me'], initialUser);

    assert.strictEqual(store.getState().auth.isAuthenticated, true);
    assert.strictEqual(queryClient.getQueryData(['auth', 'me'])?.name, 'Phạm Minh Tuấn');

    // Trigger logout
    await performLogout({ callApi: true, redirect: false });

    // Verify backend received exact schema { refreshToken }
    assert.strictEqual(logoutCalls, 1, 'Logout API should have been called once');
    assert.deepStrictEqual(
      logoutReceivedBody,
      { refreshToken: 'sample-refresh-token-456' },
      'Logout body must strictly contain { refreshToken }'
    );

    // Verify storage cleared
    assert.strictEqual(tokenStorage.getAccessToken(), null, 'Access token must be cleared');
    assert.strictEqual(tokenStorage.getRefreshToken(), null, 'Refresh token must be cleared');
    assert.strictEqual(tokenStorage.getUser(), null, 'User data must be cleared from storage');

    // Verify Redux state cleared
    assert.strictEqual(store.getState().auth.isAuthenticated, false, 'Redux must reflect unauthenticated');
    assert.strictEqual(store.getState().auth.user, null, 'Redux user must be null');
    assert.strictEqual(store.getState().auth.accessToken, null, 'Redux accessToken must be null');

    // Verify QueryClient cache cleared
    assert.strictEqual(queryClient.getQueryData(['auth', 'me']), undefined, 'TanStack Query cache must be cleared');

    console.log('  ✅ Clean logout tests passed!\n');
  } finally {
    mockAuthServer.close();
  }

  // ----------------------------------------------------
  // Test 5: Locked Account Handling (isActive=false & 401 detection)
  // ----------------------------------------------------
  console.log('👉 [5/8] Testing Locked Account Handling (isActive=false -> Clean Logout)...');

  let lockedServerCalls = 0;
  const mockLockedServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');

      if (req.url === '/api/auth/me' && req.method === 'GET') {
        lockedServerCalls++;
        // Simulate inactive user rejection from backend
        res.writeHead(401);
        res.end(
          JSON.stringify({
            code: 'ACCOUNT_LOCKED',
            message: 'User account is inactive or not found',
            requestId: 'req-locked-001',
          })
        );
        return;
      }

      res.writeHead(404);
      res.end(JSON.stringify({ code: 'NOT_FOUND' }));
    });
  });

  await new Promise((resolve) => mockLockedServer.listen(9879, resolve));

  try {
    const { apiClient, setAuthCallbacks } = await import('../src/api/client.ts');
    const { tokenStorage } = await import('../src/lib/tokenStorage.ts');
    const { store } = await import('../src/store/index.ts');
    const { setCredentials } = await import('../src/store/authSlice.ts');
    const { performLogout } = await import('../src/features/auth/services/performLogout.ts');

    apiClient.defaults.baseURL = 'http://127.0.0.1:9879';

    let failureReason = '';
    setAuthCallbacks({
      onAuthFailure: (reason) => {
        failureReason = reason || '';
        performLogout({ callApi: false, redirect: false, reason });
      },
    });

    tokenStorage.setTokens({
      accessToken: 'locked-access-token',
      refreshToken: 'locked-refresh-token',
    });
    store.dispatch(
      setCredentials({
        user: { ...initialUser, isActive: false },
        accessToken: 'locked-access-token',
        refreshToken: 'locked-refresh-token',
      })
    );

    let errorThrown = null;
    try {
      await apiClient.get('/api/auth/me');
    } catch (err) {
      errorThrown = err;
    }

    assert.ok(errorThrown, 'Call should fail with 401');
    assert.strictEqual(tokenStorage.getAccessToken(), null, 'Tokens should be wiped on locked account');
    assert.strictEqual(store.getState().auth.isAuthenticated, false, 'Redux auth state should be reset');
    assert.ok(
      failureReason.includes('khóa') || failureReason.includes('inactive'),
      `Failure reason should mention account locked: "${failureReason}"`
    );

    console.log('  ✅ Locked account handling tests passed!\n');
  } finally {
    mockLockedServer.close();
  }

  // ----------------------------------------------------
  // Test 6: Google OAuth Mobile Relay Allowlist & Web CSRF State
  // ----------------------------------------------------
  console.log('👉 [6/8] Testing Google OAuth Mobile Relay Allowlist & Web CSRF State...');
  const {
    getGoogleRedirectUri,
    generateOAuthState,
    saveWebOAuthContext,
    consumeWebOAuthContext,
    isAllowedMobileReturnUrl,
    parseMobileRelayState,
    buildMobileRelayRedirectUrl,
    isAndroidBrowser,
    buildAndroidIntentRedirectUrl,
    isInactiveAccountError,
    mapAuthErrorMessage,
  } = await import('../src/features/auth/utils/googleOAuth.ts');
  const { ApiError } = await import('../src/api/client.ts');

  const encodeBase64Url = (obj) =>
    Buffer.from(JSON.stringify(obj), 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');

  assert.strictEqual(
    getGoogleRedirectUri(),
    'http://localhost:5173/auth/google/callback',
    'Default Google redirectUri should derive from window.location.origin'
  );

  // Strict mobile return URL allowlist
  assert.strictEqual(
    isAllowedMobileReturnUrl('exp://127.0.0.1:8081/--/auth/google/callback'),
    true
  );
  assert.strictEqual(
    isAllowedMobileReturnUrl('auctionapp://auth/google/callback'),
    true
  );
  assert.strictEqual(isAllowedMobileReturnUrl('https://evil.com/steal'), false);
  assert.strictEqual(isAllowedMobileReturnUrl('http://evil.com/steal'), false);
  assert.strictEqual(isAllowedMobileReturnUrl('javascript:alert(1)'), false);
  assert.strictEqual(isAllowedMobileReturnUrl('exp:alert(1)'), false);
  assert.strictEqual(isAllowedMobileReturnUrl('//evil.com'), false);
  assert.strictEqual(
    isAllowedMobileReturnUrl('exp://127.0.0.1:8081/callback\nmalicious'),
    false
  );

  const validExpState = encodeBase64Url({
    p: 'mobile',
    n: 'nonce-1234',
    r: 'exp://127.0.0.1:8081/--/auth/google/callback',
  });
  const parsedExp = parseMobileRelayState(validExpState);
  assert.deepStrictEqual(parsedExp, {
    p: 'mobile',
    n: 'nonce-1234',
    r: 'exp://127.0.0.1:8081/--/auth/google/callback',
  });

  const validSchemeState = encodeBase64Url({
    p: 'mobile',
    n: 'nonce-5678',
    r: 'auctionapp://auth/google/callback',
  });
  assert.strictEqual(
    parseMobileRelayState(validSchemeState)?.r,
    'auctionapp://auth/google/callback'
  );

  const evilHttpsState = encodeBase64Url({
    p: 'mobile',
    n: 'nonce-evil',
    r: 'https://evil.com/phish',
  });
  assert.strictEqual(parseMobileRelayState(evilHttpsState), null);

  const evilJsState = encodeBase64Url({
    p: 'mobile',
    n: 'nonce-js',
    r: 'javascript:alert(1)',
  });
  assert.strictEqual(parseMobileRelayState(evilJsState), null);

  assert.strictEqual(
    parseMobileRelayState(
      encodeBase64Url({ p: 'web', n: '123', r: 'auctionapp://auth/google/callback' })
    ),
    null
  );
  assert.strictEqual(
    parseMobileRelayState(
      encodeBase64Url({ p: 'mobile', n: '', r: 'auctionapp://auth/google/callback' })
    ),
    null
  );
  assert.strictEqual(parseMobileRelayState('not-valid-base64!!!'), null);
  assert.strictEqual(parseMobileRelayState('a'.repeat(513)), null);

  const forwardedUrl = buildMobileRelayRedirectUrl(
    'exp://127.0.0.1:8081/--/auth/google/callback',
    new URLSearchParams({
      code: 'google-code-1',
      state: validExpState,
      ignored: 'drop-me',
    })
  );
  assert.ok(forwardedUrl?.startsWith('exp://127.0.0.1:8081/--/auth/google/callback?'));
  assert.ok(forwardedUrl?.includes('code=google-code-1'));
  assert.ok(!forwardedUrl?.includes('ignored='));
  assert.strictEqual(
    buildMobileRelayRedirectUrl('https://evil.com', new URLSearchParams({ code: 'x' })),
    null
  );

  // exps:// tunnel scheme & Android Chrome Intent URI conversion
  const validExpsState = encodeBase64Url({
    p: 'mobile',
    n: 'nonce-tunnel',
    r: 'exps://demo.exp.direct/--/auth/google/callback',
  });
  assert.strictEqual(
    parseMobileRelayState(validExpsState)?.r,
    'exps://demo.exp.direct/--/auth/google/callback'
  );
  assert.strictEqual(
    buildAndroidIntentRedirectUrl(
      'exp://127.0.0.1:8081/--/auth/google/callback?code=abc&state=xyz'
    ),
    'intent://127.0.0.1:8081/--/auth/google/callback?code=abc&state=xyz#Intent;scheme=exp;package=host.exp.exponent;end'
  );
  assert.strictEqual(
    buildAndroidIntentRedirectUrl('exps://demo.exp.direct/--/auth/google/callback?code=1'),
    'intent://demo.exp.direct/--/auth/google/callback?code=1#Intent;scheme=exps;package=host.exp.exponent;end'
  );
  assert.strictEqual(
    buildAndroidIntentRedirectUrl('auctionapp://auth/google/callback?code=1'),
    'intent://auth/google/callback?code=1#Intent;scheme=auctionapp;end'
  );
  assert.strictEqual(buildAndroidIntentRedirectUrl('https://evil.com'), null);
  assert.strictEqual(
    isAndroidBrowser('Mozilla/5.0 (Linux; Android 14; CPH2551) Chrome/125.0'),
    true
  );
  assert.strictEqual(
    isAndroidBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)'),
    false
  );

  // Single-use Web CSRF state + safe redirect storage
  const sessionMap = new Map();
  const mockSessionStorage = {
    getItem: (k) => sessionMap.get(k) ?? null,
    setItem: (k, v) => sessionMap.set(k, String(v)),
    removeItem: (k) => sessionMap.delete(k),
  };
  const csrfState = generateOAuthState();
  assert.ok(csrfState.length >= 16 && csrfState.length <= 512);
  saveWebOAuthContext(csrfState, '/auctions/auc-123', mockSessionStorage);
  const consumed = consumeWebOAuthContext(csrfState, mockSessionStorage);
  assert.deepStrictEqual(consumed, { valid: true, redirectTo: '/auctions/auc-123' });
  // Re-consuming same state must fail (single-use)
  assert.strictEqual(consumeWebOAuthContext(csrfState, mockSessionStorage).valid, false);
  // Mismatched state fails and unsafe redirect falls back to '/'
  saveWebOAuthContext('state-abc', 'https://evil.com', mockSessionStorage);
  assert.deepStrictEqual(consumeWebOAuthContext('wrong-state', mockSessionStorage), {
    valid: false,
    redirectTo: '/',
  });
  console.log('  ✅ Google OAuth mobile relay allowlist & CSRF state passed!\n');

  // ----------------------------------------------------
  // Test 7: Auth Error Mapping (401/409/501/502)
  // ----------------------------------------------------
  console.log('👉 [7/8] Testing Google & Local Auth Error Mapping (401/409/501/502)...');
  const googleOnlyLoginErr = new ApiError(
    'This account uses Google Sign-In. Please continue with Google.',
    'UNAUTHORIZED',
    401
  );
  assert.ok(
    mapAuthErrorMessage(googleOnlyLoginErr, 'login').includes('Tiếp tục với Google')
  );

  const wrongPasswordErr = new ApiError('Invalid credentials', 'UNAUTHORIZED', 401);
  assert.ok(
    mapAuthErrorMessage(wrongPasswordErr, 'login').includes('Email hoặc mật khẩu')
  );

  const registerGoogleConflictErr = new ApiError(
    'Account already exists with Google. Please sign in with Google.',
    'CONFLICT',
    409
  );
  assert.ok(
    mapAuthErrorMessage(registerGoogleConflictErr, 'register').includes('tạo bằng Google')
  );

  const googleLinkedConflictErr = new ApiError(
    'Email is already linked to another Google account',
    'CONFLICT',
    409
  );
  assert.ok(
    mapAuthErrorMessage(googleLinkedConflictErr, 'google').includes('tài khoản Google khác')
  );

  const googleBadCodeErr = new ApiError(
    'Invalid or expired Google authorization code',
    'UNAUTHORIZED',
    401
  );
  assert.ok(
    mapAuthErrorMessage(googleBadCodeErr, 'google').includes('không hợp lệ hoặc đã hết hạn')
  );

  const googleUnverifiedErr = new ApiError(
    'Google account email is not verified',
    'UNAUTHORIZED',
    401
  );
  assert.ok(
    mapAuthErrorMessage(googleUnverifiedErr, 'google').includes('chưa được xác minh')
  );

  const inactiveErr = new ApiError('User account is inactive', 'UNAUTHORIZED', 401);
  assert.strictEqual(isInactiveAccountError(inactiveErr), true);
  assert.ok(mapAuthErrorMessage(inactiveErr, 'google').includes('bị khóa'));

  const notConfiguredErr = new ApiError(
    'Google OAuth is not configured',
    'FEATURE_NOT_IMPLEMENTED',
    501
  );
  assert.ok(
    mapAuthErrorMessage(notConfiguredErr, 'google').includes('chưa được bật')
  );

  const upstreamErr = new ApiError('Google API unreachable', 'BAD_GATEWAY', 502);
  assert.ok(
    mapAuthErrorMessage(upstreamErr, 'google').includes('Không thể kết nối máy chủ Google')
  );
  console.log('  ✅ Auth error mapping tests passed!\n');

  // ----------------------------------------------------
  // Test 8: Google OAuth API Client (GET /url & POST /google)
  // ----------------------------------------------------
  console.log('👉 [8/8] Testing authApi.getGoogleAuthUrl & authApi.loginWithGoogle...');
  let capturedGoogleUrlQuery = '';
  let capturedGoogleLoginBody = null;

  const mockGoogleServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');

      if (req.url?.startsWith('/api/auth/google/url') && req.method === 'GET') {
        capturedGoogleUrlQuery = req.url;
        if (req.url.includes('state=trigger-501')) {
          res.writeHead(501);
          res.end(
            JSON.stringify({
              code: 'FEATURE_NOT_IMPLEMENTED',
              message: 'Google OAuth not configured',
              requestId: 'req-google-501',
            })
          );
          return;
        }
        res.writeHead(200);
        res.end(
          JSON.stringify({
            url: 'https://accounts.google.com/o/oauth2/v2/auth?client_id=test&state=abc',
          })
        );
        return;
      }

      if (req.url === '/api/auth/google' && req.method === 'POST') {
        capturedGoogleLoginBody = JSON.parse(body || '{}');
        res.writeHead(200);
        res.end(
          JSON.stringify({
            accessToken: 'google-access-token',
            refreshToken: 'google-refresh-token',
          })
        );
        return;
      }

      res.writeHead(404);
      res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found', requestId: 'req-404' }));
    });
  });

  await new Promise((resolve) => mockGoogleServer.listen(0, '127.0.0.1', resolve));

  try {
    const addr = mockGoogleServer.address();
    const { apiClient } = await import('../src/api/client.ts');
    const { authApi } = await import('../src/api/auth.api.ts');
    apiClient.defaults.baseURL = `http://127.0.0.1:${addr.port}`;

    const urlRes = await authApi.getGoogleAuthUrl({
      redirectUri: 'http://localhost:5173/auth/google/callback',
      state: 'csrf-xyz',
    });
    assert.ok(urlRes.url.startsWith('https://accounts.google.com/'));
    assert.ok(capturedGoogleUrlQuery.includes('redirectUri='));
    assert.ok(capturedGoogleUrlQuery.includes('state=csrf-xyz'));

    let err501 = null;
    try {
      await authApi.getGoogleAuthUrl({
        redirectUri: 'http://localhost:5173/auth/google/callback',
        state: 'trigger-501',
      });
    } catch (e) {
      err501 = e;
    }
    assert.strictEqual(err501?.statusCode, 501);
    assert.strictEqual(err501?.code, 'FEATURE_NOT_IMPLEMENTED');

    const tokens = await authApi.loginWithGoogle({
      code: 'auth-code-123',
      redirectUri: 'http://localhost:5173/auth/google/callback',
    });
    assert.strictEqual(tokens.accessToken, 'google-access-token');
    assert.strictEqual(tokens.refreshToken, 'google-refresh-token');
    assert.deepStrictEqual(capturedGoogleLoginBody, {
      code: 'auth-code-123',
      redirectUri: 'http://localhost:5173/auth/google/callback',
    });
    assert.strictEqual('idToken' in capturedGoogleLoginBody, false);

    console.log('  ✅ Google OAuth API client tests passed!\n');
  } finally {
    mockGoogleServer.close();
  }

  // ----------------------------------------------------
  // Test 9: Admin User Management API Client (getUsers + updateUserStatus)
  // ----------------------------------------------------
  console.log('👉 [9/9] Testing Admin User Management API Client...');
  let capturedUsersQueryUrl = '';
  let capturedStatusPatchBody = null;

  const mockAdminUsersServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');

      if (req.url?.startsWith('/api/admin/users?') && req.method === 'GET') {
        capturedUsersQueryUrl = req.url;
        res.writeHead(200);
        res.end(
          JSON.stringify({
            items: [
              {
                id: '10000000-0000-4000-8000-000000000001',
                email: 'seller@auction.test',
                name: 'Nguyễn Người Bán',
                role: 'SELLER',
                avatarUrl: null,
                provider: 'GOOGLE',
                isActive: true,
                isEmailVerified: true,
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

      if (
        req.url === '/api/admin/users/10000000-0000-4000-8000-000000000001/status' &&
        req.method === 'PATCH'
      ) {
        capturedStatusPatchBody = JSON.parse(body || '{}');
        res.writeHead(200);
        res.end(
          JSON.stringify({
            id: '10000000-0000-4000-8000-000000000001',
            email: 'seller@auction.test',
            name: 'Nguyễn Người Bán',
            role: 'SELLER',
            avatarUrl: null,
            provider: 'GOOGLE',
            isActive: Boolean(capturedStatusPatchBody.isActive),
            isEmailVerified: true,
            createdAt: '2026-12-18T10:00:00.000Z',
          })
        );
        return;
      }

      res.writeHead(404);
      res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found', requestId: 'r404' }));
    });
  });

  await new Promise((resolve) => mockAdminUsersServer.listen(0, '127.0.0.1', resolve));

  try {
    const addr = mockAdminUsersServer.address();
    const { apiClient } = await import('../src/api/client.ts');
    const { adminApi } = await import('../src/api/admin.api.ts');
    apiClient.defaults.baseURL = `http://127.0.0.1:${addr.port}`;

    const usersPage = await adminApi.getUsers({
      page: 1,
      pageSize: 15,
      role: 'SELLER',
      isActive: 'true',
      isEmailVerified: 'true',
      search: 'seller',
    });
    assert.strictEqual(usersPage.total, 1);
    assert.strictEqual(usersPage.items[0].provider, 'GOOGLE');
    assert.ok(capturedUsersQueryUrl.includes('role=SELLER'));
    assert.ok(capturedUsersQueryUrl.includes('isActive=true'));
    assert.ok(capturedUsersQueryUrl.includes('isEmailVerified=true'));

    const bannedUser = await adminApi.updateUserStatus(
      '10000000-0000-4000-8000-000000000001',
      false
    );
    assert.deepStrictEqual(capturedStatusPatchBody, { isActive: false });
    assert.strictEqual(bannedUser.isActive, false);
    console.log('  ✅ Admin user management API client tests passed!\n');
  } finally {
    mockAdminUsersServer.close();
  }

  console.log('====================================================');
  console.log('🎉 ALL AUTH & PROFILE TESTS PASSED SUCCESSFULLY!');
  console.log('====================================================');
}

testAuth().catch((err) => {
  console.error('❌ Auth Verification failed:', err);
  process.exit(1);
});

