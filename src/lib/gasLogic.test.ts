import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AcademicDocumentBackendEngine,
  buildBulkImportTemplateCsv,
  DEFAULT_CATEGORIES,
  DEFAULT_PAGE_SIZE,
  escapeCsvCell,
  formatThaiBuddhistDate,
  isSafeHttpsUrl,
  isValidAcademicYear,
  paginateItems,
  parseCsvRows,
  sanitizeFormulaCell,
  validateUploadFileMeta,
} from './gasLogic';

test('formula injection neutralization protects Sheets and CSV cells', () => {
  assert.equal(sanitizeFormulaCell('=CMD()'), "'=CMD()");
  assert.equal(sanitizeFormulaCell('+1+2'), "'+1+2");
  assert.equal(sanitizeFormulaCell('-SUM(A1:A2)'), "'-SUM(A1:A2)");
  assert.equal(sanitizeFormulaCell('@import'), "'@import");
  assert.equal(sanitizeFormulaCell('เอกสารวิชาการทั่วไป'), 'เอกสารวิชาการทั่วไป');

  assert.equal(escapeCsvCell('=HYPERLINK("https://evil.test")'), `"'=HYPERLINK(""https://evil.test"")"`);
  assert.equal(escapeCsvCell('เอกสาร, รุ่นที่ 1\nหมายเหตุ'), '"เอกสาร, รุ่นที่ 1\nหมายเหตุ"');
});

test('HTTPS URL validator blocks unsafe protocols and local/private targets', () => {
  assert.equal(isSafeHttpsUrl('https://drive.google.com/file/d/abc123/view'), true);
  assert.equal(isSafeHttpsUrl('https://docs.google.com/document/d/xyz/edit'), true);
  assert.equal(isSafeHttpsUrl('http://example.com/file.pdf'), false);
  assert.equal(isSafeHttpsUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpsUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpsUrl('https://localhost:3000/secret'), false);
  assert.equal(isSafeHttpsUrl('https://169.254.169.254/latest/meta-data'), false);
});

test('file upload validator enforces allowed extensions and max size limit', () => {
  assert.equal(validateUploadFileMeta('curriculum.pdf', 1024 * 500, 10).valid, true);
  assert.equal(validateUploadFileMeta('plan.docx', 1024 * 500, 10).valid, true);
  assert.equal(validateUploadFileMeta('malware.exe', 1024, 10).valid, false);
  assert.equal(validateUploadFileMeta('script.html', 1024, 10).valid, false);
  assert.equal(validateUploadFileMeta('empty.pdf', 0, 10).valid, false);
  assert.equal(validateUploadFileMeta('huge.pdf', 11 * 1024 * 1024, 10).valid, false);
});

test('Thai Buddhist Era date formatting converts Gregorian year to B.E.', () => {
  assert.equal(formatThaiBuddhistDate('2026-12-01T05:00:00.000Z'), '1 ธ.ค. 2569');
  assert.equal(formatThaiBuddhistDate(''), '-');
});

test('Passcode auth denies missing/invalid tokens and enforces rate limiting', () => {
  const engine = new AcademicDocumentBackendEngine({ initialPasscode: '212224236' });

  const pubData = engine.getPublicInitialData();
  assert.equal(pubData.success, true);
  assert.equal(pubData.categories.length, DEFAULT_CATEGORIES.length);
  // Drafts and deleted docs must NEVER leak into public data
  assert.equal(pubData.documents.some((d) => d.id === 'doc-007' || d.id === 'doc-008'), false);

  // Missing or forged token must be denied with unauthorized: true
  const noToken = engine.getAdminDashboardData('');
  assert.equal(noToken.success, false);
  assert.equal((noToken as { unauthorized?: boolean }).unauthorized, true);

  const forgedSave = engine.saveDocument('forged-token-123', {
    title: 'Unauthorized',
    categoryId: 'cat-01',
    status: 'PUBLISHED',
    attachmentType: 'URL',
    externalUrl: 'https://example.com/a.pdf',
  });
  assert.equal(forgedSave.success, false);
  assert.equal((forgedSave as { unauthorized?: boolean }).unauthorized, true);

  // Missing username or wrong username/passcode rejected
  assert.equal(engine.loginAdmin('212224236', 'test-client', 'ADMIN', '').success, false);
  assert.equal(engine.loginAdmin('212224236', 'test-client', 'ADMIN', 'wronguser').success, false);
  const badLogin = engine.loginAdmin('000000', 'test-client', 'ADMIN', 'admin2');
  assert.equal(badLogin.success, false);

  // Correct username (admin2) + passcode issues valid session token
  const okLogin = engine.loginAdmin('212224236', 'test-client', 'ADMIN', 'admin2');
  assert.equal(okLogin.success, true);
  assert.ok(okLogin.token);
  assert.equal(engine.verifyAdminToken(okLogin.token!), true);

  // Logout immediately revokes token
  engine.logoutAdmin(okLogin.token!);
  assert.equal(engine.verifyAdminToken(okLogin.token!), false);
  const afterLogout = engine.getAdminDashboardData(okLogin.token!);
  assert.equal(afterLogout.success, false);
  assert.equal((afterLogout as { unauthorized?: boolean }).unauthorized, true);

  // Rate limiting blocks after 10 consecutive failures for a client key
  for (let i = 0; i < 10; i++) {
    const res = engine.loginAdmin('wrong-pass', 'brute-client', 'ADMIN', 'admin2');
    assert.equal(res.success, false);
  }
  const rateLimited = engine.loginAdmin('212224236', 'brute-client', 'ADMIN', 'admin2');
  assert.equal(rateLimited.success, false);
  assert.equal((rateLimited as { rateLimited?: boolean }).rateLimited, true);
});

test('changeAdminPasscode updates salted hash and invalidates all previous tokens', () => {
  const engine = new AcademicDocumentBackendEngine({ initialPasscode: '212224236' });
  const sessionA = engine.loginAdmin('212224236', 'client-a', 'ADMIN', 'admin2');
  const sessionB = engine.loginAdmin('212224236', 'client-b', 'ADMIN', 'admin2');
  assert.ok(sessionA.token && sessionB.token);

  // Reject wrong current passcode
  const badCurr = engine.changeAdminPasscode(sessionA.token!, '999999', 'newpass99');
  assert.equal(badCurr.success, false);

  // Reject too-short new passcode
  const shortNew = engine.changeAdminPasscode(sessionA.token!, '212224236', '123');
  assert.equal(shortNew.success, false);

  // Valid passcode change issues a fresh token and revokes both old tokens
  const changed = engine.changeAdminPasscode(sessionA.token!, '212224236', 'rpk51Admin2569');
  assert.equal(changed.success, true);
  if (!changed.success || !('token' in changed) || !changed.token) {
    assert.fail('Expected fresh token after passcode change');
  }

  assert.equal(engine.verifyAdminToken(sessionA.token!), false);
  assert.equal(engine.verifyAdminToken(sessionB.token!), false);
  assert.equal(engine.verifyAdminToken(changed.token), true);

  // Old passcode no longer works; new passcode works with admin2
  assert.equal(engine.loginAdmin('212224236', 'client-c', 'ADMIN', 'admin2').success, false);
  assert.equal(engine.loginAdmin('rpk51Admin2569', 'client-c', 'ADMIN', 'admin2').success, true);
});

test('Admin CRUD, Request ID deduplication, edit keeping old file, soft delete & restore to DRAFT', () => {
  const engine = new AcademicDocumentBackendEngine({ initialPasscode: '212224236' });
  const login = engine.loginAdmin('212224236', 'crud-client', 'ADMIN', 'admin2');
  assert.equal(login.success, true);
  const token = login.token!;

  // 1. Create document as DRAFT with Request ID
  const reqId = 'req-unique-001';
  const created = engine.saveDocument(token, {
    requestId: reqId,
    title: 'เอกสารทดสอบระบบใหม่',
    categoryId: 'cat-06',
    description: 'รายละเอียดทดสอบ',
    academicYear: '2569',
    status: 'DRAFT',
    attachmentType: 'URL',
    externalUrl: 'https://drive.google.com/file/d/testFile99/view',
  });
  assert.equal(created.success, true);
  if (!created.success || !('id' in created) || !created.id) {
    assert.fail('Expected created document id');
  }
  const createdId = created.id;

  // Duplicate submission with same Request ID must be rejected
  const dup = engine.saveDocument(token, {
    requestId: reqId,
    title: 'เอกสารทดสอบระบบใหม่',
    categoryId: 'cat-06',
    status: 'DRAFT',
    attachmentType: 'URL',
    externalUrl: 'https://drive.google.com/file/d/testFile99/view',
  });
  assert.equal(dup.success, false);
  assert.equal('duplicate' in dup && dup.duplicate, true);

  // While DRAFT, must not appear in public library
  assert.equal(engine.getPublicInitialData().documents.some((d) => d.id === createdId), false);

  // 2. Edit metadata without replacing file -> keeps original URL
  const edited = engine.saveDocument(token, {
    id: createdId,
    title: 'เอกสารทดสอบระบบใหม่ (แก้ไขแล้ว)',
    categoryId: 'cat-06',
    status: 'PUBLISHED',
    attachmentType: '',
  });
  assert.equal(edited.success, true);

  const publicAfterPublish = engine.getPublicInitialData().documents.find((d) => d.id === createdId);
  assert.ok(publicAfterPublish);
  assert.equal(publicAfterPublish.title, 'เอกสารทดสอบระบบใหม่ (แก้ไขแล้ว)');
  assert.equal(publicAfterPublish.viewUrl, 'https://drive.google.com/file/d/testFile99/view');

  // 3. Download click increments counter
  const dl = engine.recordDownloadClick(createdId);
  assert.equal(dl.success, true);
  assert.equal(dl.downloadCount, 1);

  // 4. Soft delete hides from public library and moves to deleted list
  const delRes = engine.softDeleteDocument(token, createdId);
  assert.equal(delRes.success, true);
  assert.equal(engine.getPublicInitialData().documents.some((d) => d.id === createdId), false);

  // 5. Restore returns document to DRAFT (not immediately PUBLISHED)
  const restoreRes = engine.restoreDocument(token, createdId);
  assert.equal(restoreRes.success, true);
  const adminDash = engine.getAdminDashboardData(token);
  if (!adminDash.success || !('documents' in adminDash)) {
    assert.fail('Expected admin dashboard documents');
  }
  const adminDoc = adminDash.documents.find((d) => d.id === createdId);
  assert.ok(adminDoc);
  assert.equal(adminDoc.isDeleted, false);
  assert.equal(adminDoc.status, 'DRAFT');
  assert.equal(engine.getPublicInitialData().documents.some((d) => d.id === createdId), false);
});

test('CSV export includes UTF-8 BOM and JSON export excludes secrets', () => {
  const engine = new AcademicDocumentBackendEngine({ initialPasscode: '212224236' });
  const token = engine.loginAdmin('212224236', 'export-client', 'ADMIN', 'admin2').token!;

  const csv = engine.exportDocumentsCsv(token);
  assert.equal(csv.success, true);
  if (!csv.success || !('content' in csv)) {
    assert.fail('Expected CSV export content');
  }
  assert.ok(csv.content.startsWith('\uFEFF'));
  assert.match(csv.filename, /^academic_documents_\d{4}-\d{2}-\d{2}\.csv$/);

  const json = engine.exportBackupJson(token);
  assert.equal(json.success, true);
  if (!json.success || !('content' in json)) {
    assert.fail('Expected JSON export content');
  }
  assert.match(json.filename, /^academic_backup_\d{4}-\d{2}-\d{2}\.json$/);
  const parsed = JSON.parse(json.content);
  assert.equal(parsed.settings.schoolName, 'โรงเรียนราชประชานุเคราะห์ 51 จังหวัดบุรีรัมย์');
  assert.equal('passcodeHashHex' in parsed, false);
  assert.equal('adminEmails' in parsed, false);
  assert.ok(Array.isArray(parsed.categories));
  assert.ok(Array.isArray(parsed.academicYears));
  assert.ok(Array.isArray(parsed.documents));
});

test('Academic year management validates 4-digit B.E. years, prevents duplicates, and requires Admin token', () => {
  assert.equal(isValidAcademicYear('2570'), true);
  assert.equal(isValidAcademicYear('2569'), true);
  assert.equal(isValidAcademicYear('2026'), false);
  assert.equal(isValidAcademicYear('257'), false);
  assert.equal(isValidAcademicYear('abcd'), false);

  const engine = new AcademicDocumentBackendEngine({ initialPasscode: '212224236' });

  // Unauthenticated call must fail
  const unauth = engine.saveAcademicYear('', { year: '2575' });
  assert.equal(unauth.success, false);
  assert.equal('unauthorized' in unauth && unauth.unauthorized, true);

  const token = engine.loginAdmin('212224236', 'year-client', 'ADMIN', 'admin2').token!;

  // Invalid format rejected
  assert.equal(engine.saveAcademicYear(token, { year: '2026' }).success, false);

  // Add new academic year 2575
  const added = engine.saveAcademicYear(token, { year: '2575' });
  assert.equal(added.success, true);
  assert.equal(engine.getPublicInitialData().academicYears.includes('2575'), true);

  // Duplicate rejected
  const dup = engine.saveAcademicYear(token, { year: '2575' });
  assert.equal(dup.success, false);

  // Disable 2575 -> hidden from public filter (when no published doc uses 2575)
  const toggled = engine.toggleAcademicYearStatus(token, '2575', false);
  assert.equal(toggled.success, true);
  assert.equal(engine.getPublicInitialData().academicYears.includes('2575'), false);

  // Re-enable 2575 -> visible again
  assert.equal(engine.toggleAcademicYearStatus(token, '2575', true).success, true);
  assert.equal(engine.getPublicInitialData().academicYears.includes('2575'), true);
});

test('Pagination strictly caps items at 10 per page with accurate Next/Prev state', () => {
  const engine = new AcademicDocumentBackendEngine({ initialPasscode: '212224236' });
  const docs = engine.getPublicInitialData().documents;
  assert.ok(docs.length > DEFAULT_PAGE_SIZE, 'Preview dataset should exceed 10 items to show pagination');

  const page1 = paginateItems(docs, 1, 10);
  assert.equal(page1.items.length, 10);
  assert.equal(page1.currentPage, 1);
  assert.equal(page1.totalPages, Math.ceil(docs.length / 10));
  assert.equal(page1.startIndex, 1);
  assert.equal(page1.endIndex, 10);
  assert.equal(page1.hasPrev, false);
  assert.equal(page1.hasNext, true);

  const page2 = paginateItems(docs, 2, 10);
  assert.equal(page2.items.length, docs.length - 10);
  assert.equal(page2.currentPage, 2);
  assert.equal(page2.startIndex, 11);
  assert.equal(page2.endIndex, docs.length);
  assert.equal(page2.hasPrev, true);
  assert.equal(page2.hasNext, false);

  // Requesting more than 10 per page must still cap at 10
  const capped = paginateItems(docs, 1, 25);
  assert.equal(capped.pageSize, 10);
  assert.equal(capped.items.length, 10);

  // Out-of-bounds page numbers clamp safely
  assert.equal(paginateItems(docs, 99, 10).currentPage, page1.totalPages);
  assert.equal(paginateItems(docs, 0, 10).currentPage, 1);
});

test('RBAC separates ADMIN and STAFF strictly and Admin manages Staff usernames & passwords', () => {
  const engine = new AcademicDocumentBackendEngine({
    initialPasscode: '212224236',
    initialStaffUsername: 'staff1',
    initialStaffDisplayName: 'เจ้าหน้าที่กรอกข้อมูล 1',
    initialStaffPasscode: '223344',
  });

  // Public documents include recorder credit (publisher)
  const initialPub = engine.getPublicInitialData();
  assert.ok(initialPub.documents.length > 0);
  assert.ok(initialPub.documents.every((d) => typeof d.publisher === 'string' && d.publisher.trim().length > 0));

  // Admin logs in with username admin2 + passcode
  const adminLogin = engine.loginAdmin('212224236', 'admin-client', 'ADMIN', 'admin2');
  assert.equal(adminLogin.success, true);
  assert.equal(adminLogin.role, 'ADMIN');
  assert.equal(engine.verifyAdminToken(adminLogin.token!), true);
  const adminToken = adminLogin.token!;

  // Admin dashboard includes sanitized staffUsers (no password hash or salt leaked)
  const adminDash = engine.getAdminDashboardData(adminToken);
  assert.equal(adminDash.success, true);
  if (!adminDash.success || !('staffUsers' in adminDash)) {
    assert.fail('Expected staffUsers in admin dashboard');
  }
  assert.equal(adminDash.staffUsers.length, 1);
  assert.equal(adminDash.staffUsers[0].username, 'staff1');
  assert.equal('passwordHashHex' in adminDash.staffUsers[0], false);
  assert.equal('passwordSaltHex' in adminDash.staffUsers[0], false);

  // Admin creates a new named Staff account (kru_wipada)
  const badShortUser = engine.saveStaffUser(adminToken, {
    username: 'ab',
    displayName: 'ครูสั้น',
    password: 'password123',
  });
  assert.equal(badShortUser.success, false);

  const collideAdmin = engine.saveStaffUser(adminToken, {
    username: 'ADMIN2',
    displayName: 'ซ้ำแอดมิน',
    password: 'password123',
  });
  assert.equal(collideAdmin.success, false);

  const createdStaff = engine.saveStaffUser(adminToken, {
    username: 'kru_wipada',
    displayName: 'ครูวิภาดา รักเรียน (งานหลักสูตร)',
    password: 'wipada2569',
  });
  assert.equal(createdStaff.success, true);
  if (!createdStaff.success || !('id' in createdStaff) || !createdStaff.id) {
    assert.fail('Expected created staff user id');
  }
  const wipadaId = createdStaff.id;

  // Duplicate username (case-insensitive) rejected
  const dupStaff = engine.saveStaffUser(adminToken, {
    username: 'KRU_WIPADA',
    displayName: 'ซ้ำชื่อผู้ใช้',
    password: 'password123',
  });
  assert.equal(dupStaff.success, false);

  // Staff login rejects empty username, unknown username, or wrong password
  assert.equal(engine.loginAdmin('wipada2569', 'staff-client', 'STAFF', '').success, false);
  assert.equal(engine.loginAdmin('wipada2569', 'staff-client', 'STAFF', 'unknown_user').success, false);
  assert.equal(engine.loginAdmin('212224236', 'staff-client', 'STAFF', 'kru_wipada').success, false);

  // Staff login succeeds with Admin-assigned username + password (auto-detected even if requestedRole is ADMIN)
  const staffAutoLogin = engine.loginAdmin('wipada2569', 'staff-client', 'ADMIN', 'kru_wipada');
  assert.equal(staffAutoLogin.success, true);
  assert.equal(staffAutoLogin.role, 'STAFF');
  assert.equal(staffAutoLogin.displayName, 'ครูวิภาดา รักเรียน (งานหลักสูตร)');
  assert.ok(staffAutoLogin.token);
  const staffToken = staffAutoLogin.token!;

  // Staff token must NOT pass verifyAdminToken (protects Admin Studio /api/admin/sources)
  assert.equal(engine.verifyAdminToken(staffToken), false);

  // Staff dashboard omits deleted documents and staffUsers list
  const staffDash = engine.getAdminDashboardData(staffToken);
  assert.equal(staffDash.success, true);
  if (!staffDash.success || !('documents' in staffDash)) {
    assert.fail('Expected staff dashboard data');
  }
  assert.equal(staffDash.role, 'STAFF');
  assert.equal(staffDash.documents.some((d) => d.isDeleted), false);
  assert.equal(staffDash.staffUsers.length, 0);

  // Staff CAN create a new published document and automatically gets recorder credit
  const createdByStaff = engine.saveDocument(staffToken, {
    title: 'เอกสารบันทึกโดยเจ้าหน้าที่ทดสอบ',
    categoryId: 'cat-06',
    description: 'บันทึกทดสอบเครดิตผู้บันทึก',
    academicYear: '2569',
    status: 'PUBLISHED',
    attachmentType: 'URL',
    externalUrl: 'https://drive.google.com/file/d/staffDoc01/view',
  });
  assert.equal(createdByStaff.success, true);
  if (!createdByStaff.success || !('id' in createdByStaff) || !createdByStaff.id) {
    assert.fail('Expected created doc id');
  }
  const staffDocId = createdByStaff.id;

  // Verify recorder credit appears in public library
  const pubDoc = engine.getPublicInitialData().documents.find((d) => d.id === staffDocId);
  assert.ok(pubDoc);
  assert.equal(pubDoc.publisher, 'ครูวิภาดา รักเรียน (งานหลักสูตร)');

  // Staff CANNOT edit/delete docs, manage categories/years/staff, export, or change passcodes
  const staffForbiddenChecks = [
    engine.saveDocument(staffToken, {
      id: staffDocId,
      title: 'พยายามแก้ไขโดยเจ้าหน้าที่',
      categoryId: 'cat-06',
      status: 'PUBLISHED',
      attachmentType: '',
    }),
    engine.toggleDocumentStatus(staffToken, staffDocId, 'DRAFT'),
    engine.softDeleteDocument(staffToken, staffDocId),
    engine.restoreDocument(staffToken, 'doc-008'),
    engine.saveCategory(staffToken, { name: 'หมวดหมู่เถื่อน' }),
    engine.toggleCategoryStatus(staffToken, 'cat-01', false),
    engine.saveAcademicYear(staffToken, { year: '2580' }),
    engine.toggleAcademicYearStatus(staffToken, '2569', false),
    engine.getStaffUsers(staffToken),
    engine.saveStaffUser(staffToken, { username: 'rogue', displayName: 'Rogue', password: 'password123' }),
    engine.toggleStaffUserStatus(staffToken, wipadaId, false),
    engine.deleteStaffUser(staffToken, wipadaId),
    engine.exportDocumentsCsv(staffToken),
    engine.exportBackupJson(staffToken),
    engine.changeAdminPasscode(staffToken, '212224236', 'newadmin99'),
  ];
  for (const res of staffForbiddenChecks) {
    assert.equal(res.success, false);
    assert.equal((res as { forbidden?: boolean }).forbidden, true);
  }

  // Admin resets kru_wipada's password -> immediately invalidates kru_wipada's old token
  const resetPassRes = engine.saveStaffUser(adminToken, {
    id: wipadaId,
    username: 'kru_wipada',
    displayName: 'ครูวิภาดา รักเรียน (หัวหน้างานหลักสูตร)',
    password: 'newWipada2570',
  });
  assert.equal(resetPassRes.success, true);

  const staleStaffDash = engine.getAdminDashboardData(staffToken);
  assert.equal(staleStaffDash.success, false);
  assert.equal((staleStaffDash as { unauthorized?: boolean }).unauthorized, true);

  // Old password fails; new password works and reflects updated displayName
  assert.equal(engine.loginAdmin('wipada2569', 'staff-client-2', 'STAFF', 'kru_wipada').success, false);
  const newStaffLogin = engine.loginAdmin('newWipada2570', 'staff-client-2', 'STAFF', 'kru_wipada');
  assert.equal(newStaffLogin.success, true);
  assert.equal(newStaffLogin.displayName, 'ครูวิภาดา รักเรียน (หัวหน้างานหลักสูตร)');
  const freshStaffToken = newStaffLogin.token!;

  // Admin disables kru_wipada -> immediately revokes active session and blocks new login
  const disableRes = engine.toggleStaffUserStatus(adminToken, wipadaId, false);
  assert.equal(disableRes.success, true);
  assert.equal(engine.getAdminDashboardData(freshStaffToken).success, false);
  assert.equal(engine.loginAdmin('newWipada2570', 'staff-client-3', 'STAFF', 'kru_wipada').success, false);

  // Admin deletes kru_wipada -> documents recorded earlier remain intact
  const deleteRes = engine.deleteStaffUser(adminToken, wipadaId);
  assert.equal(deleteRes.success, true);
  assert.ok(engine.getPublicInitialData().documents.find((d) => d.id === staffDocId));

  // JSON backup never exposes staff credentials
  const backup = engine.exportBackupJson(adminToken);
  assert.equal(backup.success, true);
  if (backup.success && 'content' in backup) {
    assert.equal(backup.content.includes('passwordHashHex'), false);
    assert.equal(backup.content.includes('passwordSaltHex'), false);
  }
});

test('Bulk CSV template builder, RFC-4180 CSV parser, and bulkImportDocuments work for Admin & Staff with strict validation', () => {
  const engine = new AcademicDocumentBackendEngine({
    initialPasscode: '212224236',
    initialStaffPasscode: '223344',
    seedPreviewData: false,
  });

  // Template includes UTF-8 BOM and parses back cleanly
  const templateCsv = buildBulkImportTemplateCsv(
    DEFAULT_CATEGORIES.map((name) => ({ name, isActive: true })),
    '2569',
  );
  assert.equal(templateCsv.startsWith('\uFEFF'), true);
  const parsedTemplate = parseCsvRows(templateCsv);
  assert.equal(parsedTemplate.length, 3);
  assert.equal(parsedTemplate[0][0], 'ชื่อเอกสาร');
  assert.equal(parsedTemplate[0][1], 'หมวดหมู่');
  assert.equal(parsedTemplate[1][3], '2569');

  // Parser handles quoted commas and escaped quotes
  const parsedComplex = parseCsvRows('"แผนการสอน, ม.1","แผนการจัดการเรียนรู้","https://drive.google.com/file/d/abc123/view","2569","รายละเอียด ""สำคัญ""","เผยแพร่",""');
  assert.equal(parsedComplex.length, 1);
  assert.equal(parsedComplex[0][0], 'แผนการสอน, ม.1');
  assert.equal(parsedComplex[0][4], 'รายละเอียด "สำคัญ"');

  // Unauthenticated bulk import denied
  const unauth = engine.bulkImportDocuments('', {
    items: [{ title: 'ทดสอบ', categoryNameOrId: 'งานรับนักเรียน', externalUrl: 'https://drive.google.com/file/d/x1/view' }],
  });
  assert.equal(unauth.success, false);
  assert.equal((unauth as { unauthorized?: boolean }).unauthorized, true);

  // Staff can bulk import valid rows; invalid rows are skipped cleanly with reasons
  const staffToken = engine.loginAdmin('223344', 'bulk-staff', 'STAFF', 'staff1').token!;
  const staffImport = engine.bulkImportDocuments(staffToken, {
    requestId: 'bulk-req-1',
    items: [
      {
        rowNumber: 2,
        title: 'ประกาศรับสมัครนักเรียน 2569',
        categoryNameOrId: 'งานรับนักเรียน',
        externalUrl: 'https://drive.google.com/file/d/1ABC_ADMIT_2569/view',
        academicYear: '2569',
        description: 'รอบปกติ',
        status: 'เผยแพร่',
      },
      {
        rowNumber: 3,
        title: 'แบบร่างกิจกรรมพัฒนาผู้เรียน',
        categoryNameOrId: 'กิจกรรมพัฒนาผู้เรียน',
        externalUrl: 'https://docs.google.com/document/d/1DOC_ACT_2569/edit',
        academicYear: '2569',
        status: 'ฉบับร่าง',
      },
      {
        rowNumber: 4,
        title: 'ลิงก์ไม่ปลอดภัย',
        categoryNameOrId: 'งานรับนักเรียน',
        externalUrl: 'javascript:alert(1)',
        academicYear: '2569',
      },
      {
        rowNumber: 5,
        title: 'หมวดหมู่ไม่มีอยู่จริง',
        categoryNameOrId: 'หมวดหมู่ที่ไม่มีจริง',
        externalUrl: 'https://drive.google.com/file/d/1BAD_CAT/view',
        academicYear: '2569',
      },
    ],
  });

  assert.equal(staffImport.success, true);
  assert.equal((staffImport as { importedCount?: number }).importedCount, 2);
  assert.equal((staffImport as { skippedCount?: number }).skippedCount, 2);

  // Duplicate requestId is blocked
  const dupImport = engine.bulkImportDocuments(staffToken, {
    requestId: 'bulk-req-1',
    items: [{ title: 'ซ้ำ', categoryNameOrId: 'งานรับนักเรียน', externalUrl: 'https://drive.google.com/file/d/dup/view' }],
  });
  assert.equal(dupImport.success, false);
  assert.equal((dupImport as { duplicate?: boolean }).duplicate, true);

  // Public view shows only the PUBLISHED row with staff displayName credit
  const pubDocs = engine.getPublicInitialData().documents;
  assert.equal(pubDocs.length, 1);
  assert.equal(pubDocs[0].title, 'ประกาศรับสมัครนักเรียน 2569');
  assert.equal(pubDocs[0].categoryName, 'งานรับนักเรียน');
  assert.equal(pubDocs[0].publisher, 'เจ้าหน้าที่กรอกข้อมูล 1');

  // Batch exceeding 200 items is rejected
  const adminToken = engine.loginAdmin('212224236', 'bulk-admin', 'ADMIN', 'admin2').token!;
  const tooMany = Array.from({ length: 201 }, (_, i) => ({
    title: `เอกสาร ${i + 1}`,
    categoryNameOrId: 'งานจัดการเรียนการสอน',
    externalUrl: `https://drive.google.com/file/d/id_${i}/view`,
  }));
  assert.equal(engine.bulkImportDocuments(adminToken, { items: tooMany }).success, false);
});



