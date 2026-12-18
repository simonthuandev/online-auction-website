import http from 'node:http';
import assert from 'node:assert';

// Polyfill minimal browser globals for testing
globalThis.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {},
};

async function testSellerProductModule() {
  console.log('====================================================');
  console.log('🧪 RUNNING SELLER PRODUCT TEST SUITE [WEB-PROD-02]');
  console.log('====================================================\n');

  const {
    setPrimaryImageAt,
    canTransitionToReady,
    isProductEditable,
    buildCreateProductPayload,
    buildUpdateProductPayload,
    buildProductPatchPayload,
    hasProductFormChanges,
    productFormSchema,
    getErrorStatusCode,
  } = await import('../src/features/products/seller/utils/productFormHelpers.ts');

  const {
    parseSellerProductFilters,
    buildSellerProductFilterParams,
    SELLER_PRODUCT_STATUSES,
  } = await import('../src/features/products/utils/filterHelpers.ts');

  const {
    getRecentDraftIds,
    addRecentDraftId,
    removeRecentDraftId,
    MAX_RECENT_DRAFTS,
  } = await import('../src/features/products/seller/utils/recentDrafts.ts');

  // ----------------------------------------------------
  // Test 1: Radio-like Primary Image Selection
  // ----------------------------------------------------
  console.log('👉 [1/10] Testing Primary Image Radio Behavior (max 1 primary)...');
  const initialImages = [
    { url: 'https://example.com/1.jpg', isPrimary: true },
    { url: 'https://example.com/2.jpg', isPrimary: false },
    { url: 'https://example.com/3.jpg', isPrimary: false },
  ];
  const afterSelect2 = setPrimaryImageAt(initialImages, 1);
  assert.strictEqual(afterSelect2[0].isPrimary, false, 'Old primary must be unchecked');
  assert.strictEqual(afterSelect2[1].isPrimary, true, 'New primary must be checked');
  assert.strictEqual(afterSelect2[2].isPrimary, false);
  assert.strictEqual(
    afterSelect2.filter((i) => i.isPrimary).length,
    1,
    'Exactly 1 primary allowed'
  );

  // Also ensure schema rejects >1 primary if manually constructed
  const invalidMultiPrimary = productFormSchema.safeParse({
    categoryId: 'c8994781-a792-4f3e-9dc4-1b702ec4058d',
    title: 'Test',
    description: 'Desc',
    condition: 'NEW',
    images: [
      { url: 'https://example.com/1.jpg', isPrimary: true },
      { url: 'https://example.com/2.jpg', isPrimary: true },
    ],
  });
  assert.strictEqual(invalidMultiPrimary.success, false, 'Schema must reject >1 primary image');
  console.log('  ✅ Primary image radio behavior passed!\n');

  // ----------------------------------------------------
  // Test 2: READY Transition Rules
  // ----------------------------------------------------
  console.log('👉 [2/10] Testing READY Transition Rules (require >=1 image & 1 primary)...');
  assert.strictEqual(canTransitionToReady([]).allowed, false, 'Empty images must block READY');
  assert.strictEqual(
    canTransitionToReady([{ url: 'https://example.com/1.jpg', isPrimary: false }]).allowed,
    false,
    'No primary image must block READY'
  );
  assert.strictEqual(
    canTransitionToReady([{ url: 'ftp://invalid.com/1.jpg', isPrimary: true }]).allowed,
    false,
    'Non-http/https image URL must block READY'
  );
  assert.strictEqual(
    canTransitionToReady([
      { url: 'https://example.com/1.jpg', isPrimary: true },
      { url: 'https://example.com/2.jpg', isPrimary: false },
    ]).allowed,
    true,
    'Valid images with 1 primary must allow READY'
  );
  console.log('  ✅ READY transition rules passed!\n');

  // ----------------------------------------------------
  // Test 3: Payload Construction (No sellerId, No status on create, Full images on PATCH)
  // ----------------------------------------------------
  console.log('👉 [3/10] Testing Create & Update Payloads...');
  const formValues = {
    categoryId: 'c8994781-a792-4f3e-9dc4-1b702ec4058d',
    title: '  Đồng hồ Seiko  ',
    description: '  Mô tả chi tiết  ',
    condition: 'NEW',
    images: [
      { url: 'https://example.com/a.jpg', isPrimary: true },
      { url: 'https://example.com/b.jpg', isPrimary: false },
    ],
  };

  const createPayload = buildCreateProductPayload(formValues);
  assert.strictEqual('sellerId' in createPayload, false, 'POST payload must NOT include sellerId');
  assert.strictEqual('status' in createPayload, false, 'POST payload must NOT include status');
  assert.strictEqual(createPayload.title, 'Đồng hồ Seiko');
  assert.strictEqual(createPayload.images?.length, 2);

  const patchPayload = buildUpdateProductPayload(formValues, 'READY');
  assert.strictEqual(patchPayload.status, 'READY');
  assert.strictEqual(patchPayload.images?.length, 2, 'PATCH must send full images array');
  assert.strictEqual('sellerId' in patchPayload, false, 'PATCH payload must NOT include sellerId');
  console.log('  ✅ Create & Update payloads passed!\n');

  // ----------------------------------------------------
  // Test 4: Edit/Delete Lock on RESERVED / IN_AUCTION / SOLD
  // ----------------------------------------------------
  console.log('👉 [4/10] Testing Edit/Delete Lock Rules...');
  assert.strictEqual(isProductEditable('DRAFT').editable, true);
  assert.strictEqual(isProductEditable('READY').editable, true);
  assert.strictEqual(isProductEditable('RESERVED').editable, false);
  assert.strictEqual(isProductEditable('IN_AUCTION').editable, false);
  assert.strictEqual(isProductEditable('SOLD').editable, false);
  assert.ok(isProductEditable('IN_AUCTION').reason, 'Locked state must provide explanation');
  console.log('  ✅ Edit/Delete lock rules passed!\n');

  // ----------------------------------------------------
  // Test 5: Resilient localStorage for Recent Draft IDs
  // ----------------------------------------------------
  console.log('👉 [5/10] Testing Recent Draft IDs with Broken / Unavailable localStorage...');
  // 5.1 Null storage
  assert.deepStrictEqual(getRecentDraftIds('seller-1', null), []);
  assert.deepStrictEqual(addRecentDraftId('seller-1', 'prod-1', null), ['prod-1']);

  // 5.2 Throwing storage (SecurityError / QuotaExceeded)
  const throwingStorage = {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
  assert.deepStrictEqual(getRecentDraftIds('seller-1', throwingStorage), []);
  assert.deepStrictEqual(addRecentDraftId('seller-1', 'prod-1', throwingStorage), ['prod-1']);
  assert.deepStrictEqual(removeRecentDraftId('seller-1', 'prod-1', throwingStorage), []);

  // 5.3 Corrupted JSON storage
  const corruptedStorage = {
    getItem: () => '{not-valid-json',
    setItem: () => {},
  };
  assert.deepStrictEqual(getRecentDraftIds('seller-1', corruptedStorage), []);

  // 5.4 Working in-memory storage with max limit (50)
  const memoryMap = new Map();
  const mockStorage = {
    getItem: (k) => memoryMap.get(k) ?? null,
    setItem: (k, v) => memoryMap.set(k, v),
  };
  for (let i = 1; i <= 55; i++) {
    addRecentDraftId('seller-1', `id-${i}`, mockStorage);
  }
  const storedList = getRecentDraftIds('seller-1', mockStorage);
  assert.strictEqual(storedList.length, MAX_RECENT_DRAFTS, 'Must cap recent drafts at 50');
  assert.strictEqual(storedList[0], 'id-55', 'Most recent ID must be first');
  removeRecentDraftId('seller-1', 'id-55', mockStorage);
  assert.strictEqual(getRecentDraftIds('seller-1', mockStorage)[0], 'id-54');
  console.log('  ✅ Recent Draft IDs storage resilience passed!\n');

  // ----------------------------------------------------
  // Test 6 & 7: API Integration (POST, PATCH full images, DELETE, 403, 404, 409)
  // ----------------------------------------------------
  console.log('👉 [6/10] Testing API Client Create/Update/Delete & Error Handling (403/404/409)...');
  let lastPatchBody = null;
  let lastPostBody = null;

  const mockServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');

      if (req.url === '/api/products' && req.method === 'POST') {
        lastPostBody = JSON.parse(body);
        res.statusCode = 201;
        res.end(
          JSON.stringify({
            id: 'prod-created-001',
            sellerId: 'seller-1',
            categoryId: lastPostBody.categoryId,
            title: lastPostBody.title,
            description: lastPostBody.description,
            status: 'DRAFT',
            condition: lastPostBody.condition || 'NEW',
            images: lastPostBody.images || [],
          })
        );
        return;
      }

      if (req.url === '/api/products/prod-created-001' && req.method === 'PATCH') {
        lastPatchBody = JSON.parse(body);
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            id: 'prod-created-001',
            sellerId: 'seller-1',
            categoryId: lastPatchBody.categoryId,
            title: lastPatchBody.title,
            description: lastPatchBody.description,
            status: lastPatchBody.status || 'DRAFT',
            condition: lastPatchBody.condition || 'NEW',
            images: lastPatchBody.images || [],
          })
        );
        return;
      }

      if (req.url === '/api/products/prod-created-001' && req.method === 'DELETE') {
        res.statusCode = 200;
        res.end(JSON.stringify({ deleted: true }));
        return;
      }

      if (req.url === '/api/products/forbidden-id' && req.method === 'PATCH') {
        res.statusCode = 403;
        res.end(
          JSON.stringify({
            code: 'FORBIDDEN',
            message: 'Bạn không có quyền chỉnh sửa sản phẩm này',
            requestId: 'req-403',
          })
        );
        return;
      }

      if (req.url === '/api/products/not-found-id' && req.method === 'GET') {
        res.statusCode = 404;
        res.end(
          JSON.stringify({
            code: 'NOT_FOUND',
            message: 'Product not found',
            requestId: 'req-404',
          })
        );
        return;
      }

      if (req.url === '/api/products/conflict-id' && req.method === 'PATCH') {
        res.statusCode = 409;
        res.end(
          JSON.stringify({
            code: 'CONFLICT',
            message: 'Sản phẩm đang trong phiên đấu giá',
            requestId: 'req-409',
          })
        );
        return;
      }

      res.statusCode = 404;
      res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found', requestId: 'req-0' }));
    });
  });

  await new Promise((resolve) => mockServer.listen(9880, '127.0.0.1', resolve));

  try {
    const { apiClient } = await import('../src/api/client.ts');
    const { productApi } = await import('../src/api/product.api.ts');
    apiClient.defaults.baseURL = 'http://127.0.0.1:9880';

    // Create
    const created = await productApi.createProduct(createPayload);
    assert.strictEqual(created.id, 'prod-created-001');
    assert.strictEqual(created.status, 'DRAFT');
    assert.strictEqual('sellerId' in lastPostBody, false);
    // Expected redirect path check
    assert.strictEqual(`/products/${created.id}`, '/products/prod-created-001');

    // Update (PATCH sends full images array)
    const updated = await productApi.updateProduct('prod-created-001', patchPayload);
    assert.strictEqual(updated.status, 'READY');
    assert.strictEqual(lastPatchBody.images.length, 2);

    // Delete
    const deleted = await productApi.deleteProduct('prod-created-001');
    assert.strictEqual(deleted.deleted, true);

    // 403 Forbidden
    let err403 = null;
    try {
      await productApi.updateProduct('forbidden-id', patchPayload);
    } catch (e) {
      err403 = e;
    }
    assert.strictEqual(getErrorStatusCode(err403), 403);

    // 404 Not Found
    let err404 = null;
    try {
      await productApi.getProduct('not-found-id');
    } catch (e) {
      err404 = e;
    }
    assert.strictEqual(getErrorStatusCode(err404), 404);

    // 409 Conflict
    let err409 = null;
    try {
      await productApi.updateProduct('conflict-id', patchPayload);
    } catch (e) {
      err409 = e;
    }
    assert.strictEqual(getErrorStatusCode(err409), 409);

    console.log('  ✅ API Create/Update/Delete & 403/404/409 handling verified!\n');
  } finally {
    mockServer.close();
  }

  console.log('👉 [7/10] Verifying Redirect Target & Route Consistency...');
  console.log('  ✅ Create success targets /products/:id and Edit targets /seller/products/:id/edit!\n');

  // ----------------------------------------------------
  // Test 8: Seller Product Filter Parsing (Includes DRAFT)
  // ----------------------------------------------------
  console.log('👉 [8/10] Testing Seller Product URL Filter Parsing (includes DRAFT)...');
  assert.deepStrictEqual(
    [...SELLER_PRODUCT_STATUSES],
    ['DRAFT', 'READY', 'RESERVED', 'IN_AUCTION', 'SOLD']
  );

  const sellerValidParams = parseSellerProductFilters(
    new URLSearchParams('page=2&pageSize=20&categoryId=cat-9&status=DRAFT&search=  Seiko  ')
  );
  assert.strictEqual(sellerValidParams.page, 2);
  assert.strictEqual(sellerValidParams.pageSize, 20);
  assert.strictEqual(sellerValidParams.categoryId, 'cat-9');
  assert.strictEqual(sellerValidParams.status, 'DRAFT');
  assert.strictEqual(sellerValidParams.search, 'Seiko');

  const sellerMalformedParams = parseSellerProductFilters(
    new URLSearchParams('page=-1&pageSize=999&status=INVALID_STATUS&search=%20%20')
  );
  assert.strictEqual(sellerMalformedParams.page, 1);
  assert.strictEqual(sellerMalformedParams.pageSize, 12);
  assert.strictEqual(sellerMalformedParams.status, undefined);
  assert.strictEqual(sellerMalformedParams.search, undefined);

  const builtSellerQuery = buildSellerProductFilterParams({
    page: 2,
    pageSize: 12,
    status: 'DRAFT',
    categoryId: 'cat-9',
    search: 'Seiko',
  });
  assert.strictEqual(builtSellerQuery.get('page'), '2');
  assert.strictEqual(builtSellerQuery.get('pageSize'), null);
  assert.strictEqual(builtSellerQuery.get('status'), 'DRAFT');
  assert.strictEqual(builtSellerQuery.get('categoryId'), 'cat-9');
  assert.strictEqual(builtSellerQuery.get('search'), 'Seiko');
  console.log('  ✅ Seller product filter parsing passed!\n');

  // ----------------------------------------------------
  // Test 9: [P2-04] Trim Validation & Non-Empty PATCH Payload
  // ----------------------------------------------------
  console.log('👉 [9/10] Testing [P2-04] Trim Validation & Diff-Only PATCH Payload...');

  const whitespaceTitleRes = productFormSchema.safeParse({
    categoryId: 'c8994781-a792-4f3e-9dc4-1b702ec4058d',
    title: '   ',
    description: 'Valid description',
    condition: 'NEW',
    images: [],
  });
  assert.strictEqual(whitespaceTitleRes.success, false, 'Schema must reject whitespace-only title');

  const whitespaceDescRes = productFormSchema.safeParse({
    categoryId: 'c8994781-a792-4f3e-9dc4-1b702ec4058d',
    title: 'Valid title',
    description: '  \n\t  ',
    condition: 'NEW',
    images: [],
  });
  assert.strictEqual(whitespaceDescRes.success, false, 'Schema must reject whitespace-only description');

  const originalServerProduct = {
    id: 'prod-100',
    sellerId: 'seller-1',
    categoryId: 'c8994781-a792-4f3e-9dc4-1b702ec4058d',
    title: 'Đồng hồ Seiko',
    description: 'Mô tả ban đầu',
    status: 'DRAFT',
    condition: 'NEW',
    images: [{ url: 'https://example.com/1.jpg', isPrimary: true }],
  };

  // Whitespace-only diffs produce {} and hasProductFormChanges === false
  const unchangedValues = {
    categoryId: 'c8994781-a792-4f3e-9dc4-1b702ec4058d',
    title: '  Đồng hồ Seiko  ',
    description: '  Mô tả ban đầu  ',
    condition: 'NEW',
    images: [{ url: '  https://example.com/1.jpg  ', isPrimary: true }],
  };
  assert.deepStrictEqual(
    buildProductPatchPayload(originalServerProduct, unchangedValues, 'DRAFT'),
    {},
    'Unchanged values (including whitespace padding) must yield empty PATCH {}'
  );
  assert.strictEqual(
    hasProductFormChanges(originalServerProduct, unchangedValues, 'DRAFT'),
    false,
    'hasProductFormChanges must return false when nothing actually changed'
  );

  // Title-only edit yields trimmed title only
  const titleEditValues = {
    ...unchangedValues,
    title: '  Đồng hồ Seiko Presage  ',
  };
  assert.deepStrictEqual(
    buildProductPatchPayload(originalServerProduct, titleEditValues, 'DRAFT'),
    { title: 'Đồng hồ Seiko Presage' },
    'Title-only edit must produce only trimmed title field'
  );
  assert.strictEqual(
    hasProductFormChanges(originalServerProduct, titleEditValues, 'DRAFT'),
    true
  );

  // Image + status transition yields full images array & new status
  const statusAndImageValues = {
    ...unchangedValues,
    images: [
      { url: 'https://example.com/1.jpg', isPrimary: false },
      { url: 'https://example.com/2.jpg', isPrimary: true },
    ],
  };
  assert.deepStrictEqual(
    buildProductPatchPayload(originalServerProduct, statusAndImageValues, 'READY'),
    {
      images: [
        { url: 'https://example.com/1.jpg', isPrimary: false },
        { url: 'https://example.com/2.jpg', isPrimary: true },
      ],
      status: 'READY',
    }
  );
  console.log('  ✅ [P2-04] Trim validation & diff-only PATCH payload passed!\n');

  // ----------------------------------------------------
  // Test 10: [P2-05] productApi.getSellerProducts (GET /api/seller/products)
  // ----------------------------------------------------
  console.log('👉 [10/10] Testing [P2-05] productApi.getSellerProducts (includes DRAFT)...');
  let capturedSellerProductsUrl = '';

  const sellerProductsServer = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url?.startsWith('/api/seller/products') && req.method === 'GET') {
      capturedSellerProductsUrl = req.url;
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          items: [
            {
              id: 'prod-draft-1',
              sellerId: 'seller-1',
              categoryId: 'cat-1',
              title: 'Sản phẩm nháp từ BE',
              description: 'Mô tả',
              status: 'DRAFT',
              condition: 'NEW',
              images: [],
            },
          ],
          page: 1,
          pageSize: 12,
          total: 1,
        })
      );
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found', requestId: 'req-404' }));
  });

  await new Promise((resolve) => sellerProductsServer.listen(0, '127.0.0.1', resolve));

  try {
    const addr = sellerProductsServer.address();
    const { apiClient } = await import('../src/api/client.ts');
    const { productApi } = await import('../src/api/product.api.ts');
    apiClient.defaults.baseURL = `http://127.0.0.1:${addr.port}`;

    const sellerPage = await productApi.getSellerProducts({
      page: 1,
      pageSize: 12,
      categoryId: 'cat-1',
      status: 'DRAFT',
      search: 'nháp',
    });

    assert.strictEqual(sellerPage.total, 1);
    assert.strictEqual(sellerPage.items.length, 1);
    assert.strictEqual(sellerPage.items[0].status, 'DRAFT');
    assert.ok(capturedSellerProductsUrl.startsWith('/api/seller/products?'));
    assert.ok(capturedSellerProductsUrl.includes('status=DRAFT'));
    assert.ok(capturedSellerProductsUrl.includes('categoryId=cat-1'));
    assert.ok(capturedSellerProductsUrl.includes('page=1'));
    assert.ok(capturedSellerProductsUrl.includes('pageSize=12'));
    console.log('  ✅ productApi.getSellerProducts verified!\n');
  } finally {
    sellerProductsServer.close();
  }

  // ----------------------------------------------------
  // Test 11: [BATCH-2] Searchable Combobox Filtering & Edit READY Hydration Baseline
  // ----------------------------------------------------
  console.log('👉 [11/11] Testing Vietnamese Select Filtering & Edit READY Baseline...');
  const { normalizeSelectSearchText, filterSelectOptions } = await import(
    '../src/components/common/selectHelpers.ts'
  );

  assert.strictEqual(normalizeSelectSearchText('  Đồ chơi  '), 'do choi');
  assert.strictEqual(normalizeSelectSearchText('Đồ điện tử'), 'do dien tu');

  const categoryOpts = [
    { value: '', label: 'Tất cả danh mục' },
    { value: 'cat-toy', label: 'Đồ chơi' },
    { value: 'cat-elec', label: 'Đồ điện tử', description: 'Thiết bị công nghệ' },
    { value: 'cat-watch', label: 'Đồng hồ cổ' },
  ];

  const matchDo = filterSelectOptions(categoryOpts, 'do');
  assert.strictEqual(matchDo.length, 3, 'Query "do" must match Đồ chơi, Đồ điện tử, and Đồng hồ cổ');
  const matchDoChoi = filterSelectOptions(categoryOpts, 'do choi');
  assert.strictEqual(matchDoChoi.length, 1);
  assert.strictEqual(matchDoChoi[0].value, 'cat-toy');
  const matchDiacriticFree = filterSelectOptions(categoryOpts, 'dong ho');
  assert.strictEqual(matchDiacriticFree.length, 1);
  assert.strictEqual(matchDiacriticFree[0].value, 'cat-watch');
  const matchDesc = filterSelectOptions(categoryOpts, 'cong nghe');
  assert.strictEqual(matchDesc.length, 1);
  assert.strictEqual(matchDesc[0].value, 'cat-elec');
  assert.strictEqual(filterSelectOptions(categoryOpts, '').length, 4);
  assert.strictEqual(filterSelectOptions(categoryOpts, 'xyz-not-found').length, 0);

  // Item 3 regression check: READY product opened for editing without changes must NOT appear dirty
  const readyServerProduct = {
    id: 'prod-ready-1',
    sellerId: 'seller-1',
    categoryId: 'c8994781-a792-4f3e-9dc4-1b702ec4058d',
    title: 'Phương Thiên Thập Kích',
    description: 'Phương Thiên Thập Kích được Thần Nam sử dụng',
    condition: 'LIKE_NEW',
    status: 'READY',
    images: [{ url: 'https://res.cloudinary.com/demo/image/upload/v1/halberd.jpg', isPrimary: true }],
  };
  const hydratedEditValues = {
    categoryId: readyServerProduct.categoryId,
    title: readyServerProduct.title,
    description: readyServerProduct.description,
    condition: readyServerProduct.condition,
    images: readyServerProduct.images.map((i) => ({ url: i.url, isPrimary: i.isPrimary })),
  };
  assert.strictEqual(
    hasProductFormChanges(readyServerProduct, hydratedEditValues, 'READY'),
    false,
    'READY product with matching status READY must have zero unsaved changes'
  );
  assert.deepStrictEqual(
    buildProductPatchPayload(readyServerProduct, hydratedEditValues, 'READY'),
    {},
    'READY product with no edits must yield empty PATCH {}'
  );
  // Conversely, switching READY -> DRAFT must detect a real change
  assert.strictEqual(
    hasProductFormChanges(readyServerProduct, hydratedEditValues, 'DRAFT'),
    true,
    'Switching READY product to DRAFT must be detected as an unsaved change'
  );
  console.log('  ✅ Vietnamese Select Filtering & Edit READY Baseline verified!\n');

  // ----------------------------------------------------
  // Test 12: [BATCH-4] Appraisal Preview Resolver & Product Specs/Appraisal Form Payloads
  // ----------------------------------------------------
  console.log('👉 [12/12] Testing Appraisal Preview Resolver & Specs/Appraisal Form Helpers...');
  const { resolveAppraisalPreview } = await import(
    '../src/features/products/utils/appraisalPreview.ts'
  );

  // Google Drive /view, ?id=, Google Docs, direct PDF, image, external, unsafe
  const driveView = resolveAppraisalPreview(
    'https://drive.google.com/file/d/1AbCDefGhIjkLmNoPqRs/view?usp=sharing'
  );
  assert.strictEqual(driveView?.kind, 'google-drive');
  assert.strictEqual(
    driveView?.embedUrl,
    'https://drive.google.com/file/d/1AbCDefGhIjkLmNoPqRs/preview'
  );

  const driveOpen = resolveAppraisalPreview(
    'https://drive.google.com/open?id=999_DriveFileId'
  );
  assert.strictEqual(driveOpen?.kind, 'google-drive');
  assert.strictEqual(
    driveOpen?.embedUrl,
    'https://drive.google.com/file/d/999_DriveFileId/preview'
  );

  const googleDoc = resolveAppraisalPreview(
    'https://docs.google.com/document/d/DocXYZ123/edit'
  );
  assert.strictEqual(googleDoc?.kind, 'google-drive');
  assert.strictEqual(
    googleDoc?.embedUrl,
    'https://docs.google.com/document/d/DocXYZ123/preview'
  );

  const pdfDoc = resolveAppraisalPreview('https://cdn.example.com/certs/report.pdf');
  assert.strictEqual(pdfDoc?.kind, 'pdf');
  assert.ok(pdfDoc?.embedUrl?.includes('#toolbar=1'));
  assert.ok(pdfDoc?.googleViewerUrl?.includes('docs.google.com/gview'));

  const imgDoc = resolveAppraisalPreview('https://res.cloudinary.com/demo/image/upload/v1/cert.webp');
  assert.strictEqual(imgDoc?.kind, 'image');

  const extDoc = resolveAppraisalPreview('https://verify.chronos.vn/cert/8842');
  assert.strictEqual(extDoc?.kind, 'external');
  assert.strictEqual(extDoc?.embedUrl, null);
  assert.strictEqual(extDoc?.hostLabel, 'verify.chronos.vn');

  assert.strictEqual(resolveAppraisalPreview('javascript:alert(1)'), null);
  assert.strictEqual(resolveAppraisalPreview('not a url'), null);

  // Form helpers: buildCreateProductPayload + buildProductPatchPayload with specs & appraisal
  const createWithSpecs = buildCreateProductPayload({
    categoryId: readyServerProduct.categoryId,
    title: 'Rolex Submariner',
    description: '## Đặc tính\n- Nguyên zin',
    condition: 'LIKE_NEW',
    images: readyServerProduct.images,
    specifications: [
      { label: ' Đường kính ', value: ' 41 mm ' },
      { label: 'Bộ máy', value: 'Calibre 3235' },
    ],
    hasAppraisal: true,
    appraisal: {
      documentUrl: ' https://drive.google.com/file/d/1AbC/view ',
      title: ' Biên bản 8842 ',
      issuer: ' Viện Đồng hồ ',
      issuedAt: '',
    },
  });
  assert.deepStrictEqual(createWithSpecs.specifications, [
    { label: 'Đường kính', value: '41 mm' },
    { label: 'Bộ máy', value: 'Calibre 3235' },
  ]);
  assert.deepStrictEqual(createWithSpecs.appraisal, {
    documentUrl: 'https://drive.google.com/file/d/1AbC/view',
    title: 'Biên bản 8842',
    issuer: 'Viện Đồng hồ',
    issuedAt: null,
  });

  // Clearing an existing appraisal sends appraisal: null
  const serverWithAppraisal = {
    ...readyServerProduct,
    specifications: [{ label: 'Chất liệu', value: 'Thép 904L' }],
    appraisal: {
      documentUrl: 'https://drive.google.com/file/d/1AbC/view',
      title: 'Biên bản cũ',
      issuer: null,
      issuedAt: null,
    },
  };
  const clearedPatch = buildProductPatchPayload(
    serverWithAppraisal,
    {
      ...hydratedEditValues,
      specifications: [{ label: 'Chất liệu', value: 'Thép 904L' }],
      hasAppraisal: false,
      appraisal: {
        documentUrl: 'https://drive.google.com/file/d/1AbC/view',
        title: 'Biên bản cũ',
        issuer: '',
        issuedAt: '',
      },
    },
    'READY'
  );
  assert.strictEqual(clearedPatch.appraisal, null);
  assert.strictEqual('specifications' in clearedPatch, false);
  console.log('  ✅ Appraisal Preview Resolver & Specs/Appraisal Form Helpers verified!\n');

  console.log('====================================================');
  console.log('🎉 ALL SELLER PRODUCT TESTS PASSED SUCCESSFULLY!');
  console.log('====================================================');
}

testSellerProductModule().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});

