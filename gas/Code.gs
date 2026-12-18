/**
 * ============================================================================
 * ระบบดาวน์โหลดเอกสารวิชาการ (Academic Document Center)
 * กลุ่มบริหารงานวิชาการ โรงเรียนราชประชานุเคราะห์ 51 จังหวัดบุรีรัมย์
 * ============================================================================
 * ไฟล์: Code.gs (Google Apps Script Backend)
 * แนวคิด: Simple, Safe & Easy to Maintain
 *
 * [จุดตั้งค่าหลักเพียงจุดเดียวสำหรับผู้ติดตั้ง]
 * 1. ปรับข้อมูลพื้นฐานสถานศึกษาหรือรหัสผ่านเริ่มต้นใน APP_CONFIG ด้านล่าง
 * 2. กดเลือกฟังก์ชัน setupSystem แล้วกด Run (เรียกใช้) 1 ครั้ง
 *    (ระบบจะเข้ารหัสรหัสผ่านด้วย Salt + SHA-256 และเก็บไว้ใน Script Properties
 *     โดยไม่เปิดเผยรหัสผ่านให้ฝั่ง Frontend และสามารถเปลี่ยนรหัสผ่านได้ในโหมดผู้ดูแล)
 * ============================================================================
 */

var APP_CONFIG = {
  // 1. ชื่อผู้ใช้และรหัสผ่านผู้ดูแลระบบ (Admin) และบัญชีเจ้าหน้าที่กรอกข้อมูล (Staff) เริ่มต้น
  //    (รหัสผ่านจะถูกแฮชพร้อม Salt เก็บใน Script Properties เมื่อรัน setupSystem())
  //    ผู้ดูแลระบบสามารถสร้าง/แก้ไขชื่อผู้ใช้และรหัสผ่านเจ้าหน้าที่ได้จากเมนู "จัดการเจ้าหน้าที่"
  DEFAULT_ADMIN_USERNAME: 'admin2',
  DEFAULT_ADMIN_PASSCODE: '212224236',
  DEFAULT_STAFF_USERNAME: 'staff1',
  DEFAULT_STAFF_DISPLAY_NAME: 'เจ้าหน้าที่กรอกข้อมูล 1',
  DEFAULT_STAFF_PASSCODE: '223344',

  // 2. โดเมน Google Workspace ของโรงเรียน และนโยบายการแชร์ไฟล์เมื่อกด "เผยแพร่"
  //    DRIVE_PUBLISH_ACCESS:
  //      'AUTO'   = ใช้เฉพาะโดเมนโรงเรียน (Google Workspace) อัตโนมัติ และสลับเป็นทุกคนที่มีลิงก์หากติดตั้งด้วยบัญชี @gmail.com ทั่วไป (แนะนำ)
  //      'DOMAIN' = บังคับเฉพาะโดเมน Google Workspace ของโรงเรียนเท่านั้น
  //      'ANYONE' = ทุกคนที่มีลิงก์สามารถเปิดดู/ดาวน์โหลดได้ (สะดวกสำหรับครูที่เปิดจากมือถือส่วนตัว)
  SCHOOL_DOMAIN: 'rpk51.ac.th',
  DRIVE_PUBLISH_ACCESS: 'AUTO',

  // 3. ข้อมูลพื้นฐานของสถานศึกษา (สามารถปรับแก้ภายหลังได้ในชีต SETTINGS)
  SYSTEM_NAME: 'ระบบดาวน์โหลดเอกสารวิชาการ',
  DEPARTMENT_NAME: 'กลุ่มบริหารงานวิชาการ',
  SCHOOL_NAME: 'โรงเรียนราชประชานุเคราะห์ 51 จังหวัดบุรีรัมย์',
  DEFAULT_LOGO_URL: '', // ใส่ลิงก์ HTTPS ของตราสัญลักษณ์โรงเรียน หรือเว้นว่างเพื่อใช้ตราเริ่มต้น

  // 4. ค่าเริ่มต้นขนาดไฟล์สูงสุดที่อนุญาตให้อัปโหลด (หน่วย: MB, สูงสุดแนะนำไม่เกิน 10 MB)
  DEFAULT_MAX_FILE_SIZE_MB: 10,

  // 5. ชื่อโฟลเดอร์ Google Drive สำหรับจัดเก็บไฟล์เอกสาร
  DRIVE_FOLDER_NAME: 'Academic_Document_Center_RPK51',

  // 6. เขตเวลาของระบบ และอายุเซสชัน (วินาที: 7200 = 2 ชั่วโมง)
  TIMEZONE: 'Asia/Bangkok',
  ADMIN_SESSION_TTL_SECONDS: 7200
};

// ชื่อชีตฐานข้อมูล (กำหนดไว้ 3 ชีตตามโครงสร้างระบบ)
var SHEET_NAMES_ = {
  DOCUMENTS: 'DOCUMENTS',
  CATEGORIES: 'CATEGORIES',
  SETTINGS: 'SETTINGS'
};

// คีย์สำหรับเก็บข้อมูลตั้งค่าภายในใน Script Properties (ไม่เปิดเผยให้ Frontend)
var PROP_KEYS_ = {
  SPREADSHEET_ID: 'ADC_SPREADSHEET_ID',
  DRIVE_FOLDER_ID: 'ADC_DRIVE_FOLDER_ID',
  SCHOOL_DOMAIN: 'ADC_SCHOOL_DOMAIN',
  ADMIN_USERNAME: 'ADC_ADMIN_USERNAME',
  PASSCODE_SALT: 'ADC_ADMIN_PASSCODE_SALT',
  PASSCODE_HASH: 'ADC_ADMIN_PASSCODE_HASH',
  PASSCODE_CUSTOM: 'ADC_ADMIN_PASSCODE_CUSTOM',
  CONFIG_ADMIN_FINGERPRINT: 'ADC_CONFIG_ADMIN_FINGERPRINT',
  TOKEN_VERSION: 'ADC_ADMIN_TOKEN_VERSION',
  STAFF_USERS_JSON: 'ADC_STAFF_USERS_JSON'
};

// หัวตารางชีต DOCUMENTS (19 คอลัมน์ตามโครงสร้างมาตรฐาน)
var DOCUMENT_HEADERS_ = [
  'id',
  'title',
  'categoryId',
  'description',
  'academicYear',
  'attachmentType',
  'fileId',
  'fileName',
  'fileUrl',
  'mimeType',
  'fileSize',
  'publisher',
  'status',
  'downloadCount',
  'createdAt',
  'updatedAt',
  'publishedAt',
  'isDeleted',
  'deletedAt'
];

// หัวตารางชีต CATEGORIES
var CATEGORY_HEADERS_ = [
  'id',
  'name',
  'isActive',
  'createdAt',
  'updatedAt'
];

// หัวตารางชีต SETTINGS
var SETTING_HEADERS_ = [
  'key',
  'value',
  'label',
  'updatedAt'
];

// หมวดหมู่เอกสารเริ่มต้น 16 หมวดหมู่
var DEFAULT_CATEGORIES_ = [
  'หลักสูตรสถานศึกษา',
  'แผนการจัดการเรียนรู้',
  'การวัดและประเมินผล',
  'งานทะเบียน',
  'งานนิเทศการจัดการเรียนรู้',
  'แบบฟอร์มงานวิชาการ',
  'ปฏิทินวิชาการ',
  'ตารางเรียนและตารางสอน',
  'งานวิจัยในชั้นเรียน',
  'ประกาศและคำสั่ง',
  'คู่มือและแนวปฏิบัติ',
  'เอกสารอื่น ๆ',
  'งานรับนักเรียน',
  'กิจกรรมพัฒนาผู้เรียน',
  'งานประกาศนียบัตรวิชาชีพ',
  'งานจัดการเรียนการสอน'
];

// ประเภทไฟล์ที่อนุญาตให้อัปโหลดโดยตรง
var ALLOWED_FILE_EXTENSIONS_ = {
  pdf: ['application/pdf'],
  doc: ['application/msword'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  xls: ['application/vnd.ms-excel'],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ppt: ['application/vnd.ms-powerpoint'],
  pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  zip: ['application/zip', 'application/x-zip-compressed', 'multipart/x-zip'],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  png: ['image/png']
};

/**
 * ============================================================================
 * 1. จุดเข้าสู่ Web App (doGet)
 * ============================================================================
 */
function doGet() {
  var title = APP_CONFIG.SYSTEM_NAME + ' | ' + APP_CONFIG.SCHOOL_NAME;
  var output = HtmlService.createHtmlOutputFromFile('index')
    .setTitle(title)
    // บังคับเพิ่ม Meta Viewport ผ่านฝั่ง Apps Script เพื่อให้ Responsive สมบูรณ์บนมือถือและแท็บเล็ต
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');

  // หมายเหตุ: หากต้องการฝังหน้าเว็บใน Google Sites ของโรงเรียน ให้ลบเครื่องหมาย // ด้านล่างออก
  // output.setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);

  return output;
}

/**
 * ============================================================================
 * 1.1 จุดรับคำขอ API สำหรับหน้าเว็บที่โฮสต์บน Netlify / Host ภายนอก (doPost)
 *     - รับ JSON ผ่าน Content-Type: text/plain;charset=utf-8 (ไม่ต้องผ่าน CORS preflight)
 *     - อนุญาตเฉพาะฟังก์ชันในรายการ API_ALLOWLIST_ เท่านั้น (ไม่อนุญาตฟังก์ชันติดตั้งหรือรีเซ็ต)
 *     - ฟังก์ชันจัดการข้อมูลทุกตัวตรวจ Session Token ฝั่ง Backend เหมือนเดิมทุกประการ
 * ============================================================================
 */
function buildJsonApiResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var rawBody = e && e.postData && typeof e.postData.contents === 'string'
      ? e.postData.contents
      : '';
    if (!rawBody) {
      return buildJsonApiResponse_({ ok: false, error: 'ไม่พบข้อมูลคำขอ (Empty request body)' });
    }

    var parsed;
    try {
      parsed = JSON.parse(rawBody);
    } catch (jsonErr) {
      return buildJsonApiResponse_({ ok: false, error: 'รูปแบบข้อมูล JSON ไม่ถูกต้อง' });
    }

    var fnName = parsed && typeof parsed.fnName === 'string' ? parsed.fnName.trim() : '';
    var args = parsed && Array.isArray(parsed.args) ? parsed.args : [];
    if (args.length > 6) {
      return buildJsonApiResponse_({ ok: false, error: 'จำนวนพารามิเตอร์เกินกำหนด' });
    }

    // รายการฟังก์ชันที่อนุญาตให้เรียกผ่าน API เท่านั้น (Explicit Allowlist)
    var API_ALLOWLIST_ = {
      getPublicInitialData: getPublicInitialData,
      recordDownloadClick: recordDownloadClick,
      loginAdmin: loginAdmin,
      logoutAdmin: logoutAdmin,
      changeAdminPasscode: changeAdminPasscode,
      getStaffUsers: getStaffUsers,
      saveStaffUser: saveStaffUser,
      toggleStaffUserStatus: toggleStaffUserStatus,
      deleteStaffUser: deleteStaffUser,
      getAdminDashboardData: getAdminDashboardData,
      saveDocument: saveDocument,
      bulkImportDocuments: bulkImportDocuments,
      toggleDocumentStatus: toggleDocumentStatus,
      softDeleteDocument: softDeleteDocument,
      restoreDocument: restoreDocument,
      saveCategory: saveCategory,
      toggleCategoryStatus: toggleCategoryStatus,
      saveAcademicYear: saveAcademicYear,
      toggleAcademicYearStatus: toggleAcademicYearStatus,
      exportDocumentsCsv: exportDocumentsCsv,
      exportBackupJson: exportBackupJson
    };

    if (!fnName || !Object.prototype.hasOwnProperty.call(API_ALLOWLIST_, fnName)) {
      return buildJsonApiResponse_({ ok: false, error: 'ไม่อนุญาตให้เรียกใช้ฟังก์ชันนี้ผ่าน API' });
    }

    var result = API_ALLOWLIST_[fnName].apply(null, args);
    return buildJsonApiResponse_({ ok: true, result: result });
  } catch (err) {
    Logger.log('[doPost] Error: ' + (err && err.stack ? err.stack : err));
    var safeMsg = (err && err.message) ? String(err.message) : 'เกิดข้อผิดพลาดในการประมวลผลฝั่งเซิร์ฟเวอร์';
    return buildJsonApiResponse_({ ok: false, error: safeMsg });
  }
}


/**
 * ============================================================================
 * 2. ฟังก์ชันติดตั้งระบบอัตโนมัติ (เลือก setupSystem จากแถบด้านบนแล้วกด Run)
 *    เรียกซ้ำได้อย่างปลอดภัย ไม่ลบหรือเขียนทับข้อมูลเดิม ไม่เขียนทับรหัสผ่านที่เปลี่ยนแล้ว
 *    หมายเหตุ: คืนค่าเฉพาะสถานะ (ไม่คืนค่า ID ภายใน) โดยแสดงสรุปเต็มใน Execution log เท่านั้น
 * ============================================================================
 */
function setupSystem() {
  setupSystem_();
  return { status: 'SUCCESS' };
}

function setupSystem_() {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);

  try {
    var props = PropertiesService.getScriptProperties();
    var ss = getOrBindSpreadsheet_(props);

    // ตั้งค่า Time Zone ของ Spreadsheet เป็น Asia/Bangkok
    if (ss.getSpreadsheetTimeZone() !== APP_CONFIG.TIMEZONE) {
      ss.setSpreadsheetTimeZone(APP_CONFIG.TIMEZONE);
    }

    // 1. สร้างหรือตรวจสอบชีต DOCUMENTS
    var docSheet = ensureSheetWithHeaders_(ss, SHEET_NAMES_.DOCUMENTS, DOCUMENT_HEADERS_);

    // 2. สร้างหรือตรวจสอบชีต CATEGORIES และเพิ่มหมวดหมู่เริ่มต้นโดยไม่สร้างซ้ำ
    var catSheet = ensureSheetWithHeaders_(ss, SHEET_NAMES_.CATEGORIES, CATEGORY_HEADERS_);
    var addedCategories = seedDefaultCategoriesIfNeeded_(catSheet);

    // 3. สร้างหรือตรวจสอบชีต SETTINGS และเพิ่มค่าเริ่มต้นเฉพาะคีย์ที่ยังไม่มี
    var setSheet = ensureSheetWithHeaders_(ss, SHEET_NAMES_.SETTINGS, SETTING_HEADERS_);
    seedDefaultSettingsIfNeeded_(setSheet);

    // 4. สร้างหรือตรวจสอบโฟลเดอร์ Google Drive (สิทธิ์ส่วนตัวเฉพาะเจ้าของระบบเป็นค่าเริ่มต้น)
    var folderInfo = ensurePrivateDriveFolder_(props);

    // 5. ตั้งค่าหรือซิงก์ชื่อผู้ใช้และรหัสผ่านผู้ดูแลและบัญชีเจ้าหน้าที่เริ่มต้นแบบแฮชพร้อม Salt
    var passcodeInitialized = ensureAdminCredentialsSynced_(props);
    var staffUsersInitialized = ensureStaffUsersInitialized_(props);

    if (APP_CONFIG.SCHOOL_DOMAIN) {
      props.setProperty(PROP_KEYS_.SCHOOL_DOMAIN, String(APP_CONFIG.SCHOOL_DOMAIN).trim().toLowerCase());
    }

    // ตรวจสอบความสมบูรณ์ของโครงสร้างฐานข้อมูล
    validateDatabaseStructure_(ss);

    var summary = {
      status: 'SUCCESS',
      spreadsheetId: ss.getId(),
      spreadsheetUrl: ss.getUrl(),
      driveFolderId: folderInfo.id,
      driveFolderName: folderInfo.name,
      driveFolderCreated: folderInfo.created,
      documentsRows: Math.max(0, docSheet.getLastRow() - 1),
      categoriesAdded: addedCategories,
      adminPasscodeInitialized: passcodeInitialized,
      staffUsersInitialized: staffUsersInitialized,
      schoolDomain: props.getProperty(PROP_KEYS_.SCHOOL_DOMAIN) || '',
      timezone: ss.getSpreadsheetTimeZone()
    };

    Logger.log('=== ติดตั้งระบบดาวน์โหลดเอกสารวิชาการสำเร็จ ===');
    Logger.log(JSON.stringify(summary, null, 2));
    return summary;
  } finally {
    lock.releaseLock();
  }
}

/**
 * ฟังก์ชันรีเซ็ตชื่อผู้ใช้และรหัสผ่านผู้ดูแลกลับเป็นค่าเริ่มต้นใน APP_CONFIG (เรียกจาก Apps Script Editor กรณีลืมรหัสผ่าน)
 */
function resetAdminPasscodeToDefault_() {
  var props = PropertiesService.getScriptProperties();
  var defaultUser = String(APP_CONFIG.DEFAULT_ADMIN_USERNAME || 'admin2').trim();
  var defaultPass = String(APP_CONFIG.DEFAULT_ADMIN_PASSCODE || '212224236').trim();
  props.deleteProperty(PROP_KEYS_.PASSCODE_CUSTOM);
  props.setProperty(PROP_KEYS_.ADMIN_USERNAME, defaultUser);
  props.setProperty(PROP_KEYS_.CONFIG_ADMIN_FINGERPRINT, computeConfigAdminFingerprint_(defaultUser, defaultPass));
  storeNewPasscodeHash_(props, defaultPass);
  Logger.log('รีเซ็ตชื่อผู้ใช้และรหัสผ่านผู้ดูแลระบบกลับเป็นค่าเริ่มต้นและยกเลิกเซสชันเก่าทั้งหมดแล้ว');
  return { status: 'RESET_SUCCESS' };
}

/**
 * ฟังก์ชันรีเซ็ตบัญชีเจ้าหน้าที่เริ่มต้นกลับเป็นค่าใน APP_CONFIG
 */
function resetStaffPasscodeToDefault_() {
  var props = PropertiesService.getScriptProperties();
  var users = readStaffUsers_(props);
  var defaultUser = String(APP_CONFIG.DEFAULT_STAFF_USERNAME || 'staff1').trim();
  var defaultDisplay = String(APP_CONFIG.DEFAULT_STAFF_DISPLAY_NAME || 'เจ้าหน้าที่กรอกข้อมูล 1').trim();
  var defaultPass = String(APP_CONFIG.DEFAULT_STAFF_PASSCODE || '223344').trim();
  var nowIso = new Date().toISOString();
  var salt = Utilities.getUuid() + Utilities.getUuid();
  var hash = computeSaltedSha256_(salt, defaultPass);
  var found = false;

  for (var i = 0; i < users.length; i++) {
    if (users[i].username.toLowerCase() === defaultUser.toLowerCase()) {
      users[i].salt = salt;
      users[i].hash = hash;
      users[i].isActive = true;
      users[i].tokenVersion = (Number(users[i].tokenVersion) || 1) + 1;
      users[i].updatedAt = nowIso;
      found = true;
      break;
    }
  }
  if (!found) {
    users.unshift({
      id: Utilities.getUuid(),
      username: defaultUser,
      displayName: defaultDisplay,
      salt: salt,
      hash: hash,
      isActive: true,
      tokenVersion: 1,
      createdAt: nowIso,
      updatedAt: nowIso
    });
  }
  writeStaffUsers_(props, users);
  Logger.log('รีเซ็ตบัญชีเจ้าหน้าที่เริ่มต้น (' + defaultUser + ') เรียบร้อยแล้ว');
  return { status: 'RESET_STAFF_SUCCESS' };
}

/**
 * ============================================================================
 * 3. Authentication API (แยกสิทธิ์ ADMIN และ STAFF ฝั่ง Backend เท่านั้น)
 * ============================================================================
 */

/**
 * เข้าสู่ระบบตามบทบาท (ADMIN = จัดการได้ทุกอย่าง, STAFF = บันทึกข้อมูลได้อย่างเดียว)
 * ออก Session Token อายุสั้นเก็บใน CacheService
 */
function loginAdmin(passcode, requestedRole, usernameInput) {
  try {
    var rawCode = String(passcode || '').trim();
    var cleanUsername = cleanText_(usernameInput, 120);

    if (!cleanUsername) {
      return { success: false, error: 'กรุณาระบุชื่อผู้ใช้' };
    }
    if (!rawCode) {
      return { success: false, error: 'กรุณากรอกรหัสผ่าน' };
    }

    // ป้องกันการเดารหัสผ่านรัว ๆ (จำกัด 10 ครั้งต่อ 5 นาที)
    if (isLoginRateLimited_('AUTH')) {
      return {
        success: false,
        error: 'มีการกรอกรหัสผ่านผิดเกินกำหนด กรุณารอสักครู่ (ประมาณ 5 นาที) แล้วลองใหม่อีกครั้ง'
      };
    }

    var props = PropertiesService.getScriptProperties();
    ensureAdminCredentialsSynced_(props);
    ensureStaffUsersInitialized_(props);

    var expectedAdminUser = ensureAdminUsername_(props);
    var resolvedRole = '';
    var matchedStaff = null;

    if (constantTimeEqual_(cleanUsername.toLowerCase(), expectedAdminUser.toLowerCase())) {
      if (verifyAdminPasscode_(props, rawCode)) {
        resolvedRole = 'ADMIN';
      }
    } else {
      var staffList = readStaffUsers_(props);
      var lowerTarget = cleanUsername.toLowerCase();
      for (var i = 0; i < staffList.length; i++) {
        var candidate = staffList[i];
        if (String(candidate.username || '').toLowerCase() === lowerTarget) {
          if (candidate.isActive && candidate.salt && candidate.hash) {
            var actualHash = computeSaltedSha256_(candidate.salt, rawCode);
            if (constantTimeEqual_(actualHash, candidate.hash)) {
              resolvedRole = 'STAFF';
              matchedStaff = candidate;
            }
          }
          break;
        }
      }
    }

    if (!resolvedRole) {
      recordFailedLoginAttempt_('AUTH');
      return {
        success: false,
        error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง หรือบัญชีถูกปิดใช้งาน'
      };
    }

    clearFailedLoginAttempts_('AUTH');
    var resolvedName = resolvedRole === 'ADMIN' ? expectedAdminUser : (matchedStaff.displayName || matchedStaff.username);
    var token = resolvedRole === 'STAFF'
      ? issueSessionToken_(props, 'STAFF', resolvedName, {
          staffId: matchedStaff.id,
          username: matchedStaff.username,
          tokenVersion: String(matchedStaff.tokenVersion || 1)
        })
      : issueSessionToken_(props, 'ADMIN', resolvedName, null);

    return {
      success: true,
      token: token,
      role: resolvedRole,
      username: resolvedRole === 'STAFF' ? matchedStaff.username : expectedAdminUser,
      displayName: resolvedName,
      expiresInSeconds: APP_CONFIG.ADMIN_SESSION_TTL_SECONDS,
      message: resolvedRole === 'STAFF'
        ? 'เข้าสู่ระบบเจ้าหน้าที่กรอกข้อมูล (' + resolvedName + ') เรียบร้อยแล้ว'
        : 'เข้าสู่โหมดผู้ดูแลระบบ (' + resolvedName + ') เรียบร้อยแล้ว'
    };
  } catch (err) {
    Logger.log('loginAdmin error: ' + err.message);
    return { success: false, error: 'ไม่สามารถตรวจสอบรหัสผ่านได้ในขณะนี้ กรุณาลองใหม่' };
  }
}

/**
 * ออกจากระบบและเพิกถอน Session Token ทันที
 */
function logoutAdmin(adminToken) {
  try {
    var cleanToken = cleanText_(adminToken, 200);
    if (cleanToken) {
      CacheService.getScriptCache().remove('ADMIN_TOK_' + cleanToken);
    }
    return { success: true, message: 'ออกจากระบบเรียบร้อยแล้ว' };
  } catch (err) {
    return { success: true };
  }
}

/**
 * เปลี่ยนรหัสผ่านผู้ดูแลระบบ (เฉพาะ ADMIN และต้องยืนยันรหัสผ่านเดิมฝั่ง Backend)
 */
function changeAdminPasscode(adminToken, currentPasscode, newPasscode) {
  var lock = LockService.getScriptLock();
  try {
    var session = requireAdminToken_(adminToken);
    var cur = String(currentPasscode || '').trim();
    var next = String(newPasscode || '').trim();

    if (!cur || !next) {
      throw createUserError_('กรุณากรอกรหัสผ่านเดิมและรหัสผ่านใหม่ให้ครบถ้วน');
    }
    if (next.length < 6 || next.length > 64) {
      throw createUserError_('รหัสผ่านใหม่ต้องมีความยาว 6 ถึง 64 ตัวอักษร');
    }
    if (cur === next) {
      throw createUserError_('รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม');
    }

    lock.waitLock(15000);
    var props = PropertiesService.getScriptProperties();
    ensureAdminCredentialsSynced_(props);

    if (!verifyAdminPasscode_(props, cur)) {
      throw createUserError_('รหัสผ่านเดิมไม่ถูกต้อง');
    }

    // บันทึกรหัสผ่านใหม่แบบแฮช + Salt และปรับ Token Version เพื่อยกเลิกเซสชันผู้ดูแลเก่าทั้งหมด
    storeNewPasscodeHash_(props, next);
    props.setProperty(PROP_KEYS_.PASSCODE_CUSTOM, '1');
    var freshToken = issueSessionToken_(props, 'ADMIN', session.displayName, null);

    return {
      success: true,
      token: freshToken,
      message: 'เปลี่ยนรหัสผ่านผู้ดูแลระบบเรียบร้อยแล้ว'
    };
  } catch (err) {
    return handleAdminError_('changeAdminPasscode', err);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * ดึงรายชื่อบัญชีเจ้าหน้าที่กรอกข้อมูลทั้งหมด (เฉพาะ ADMIN และไม่เปิดเผยแฮชรหัสผ่าน)
 */
function getStaffUsers(adminToken) {
  try {
    requireAdminToken_(adminToken);
    var props = PropertiesService.getScriptProperties();
    ensureStaffUsersInitialized_(props);
    return {
      success: true,
      staffUsers: sanitizeStaffUsers_(readStaffUsers_(props))
    };
  } catch (err) {
    return handleAdminError_('getStaffUsers', err);
  }
}

/**
 * สร้างหรือแก้ไขบัญชีเจ้าหน้าที่กรอกข้อมูล (กำหนดชื่อผู้ใช้ ชื่อผู้บันทึก และรหัสผ่าน — เฉพาะ ADMIN)
 */
function saveStaffUser(adminToken, payload) {
  var lock = LockService.getScriptLock();
  try {
    requireAdminToken_(adminToken);
    if (!payload || typeof payload !== 'object') {
      throw createUserError_('ข้อมูลบัญชีเจ้าหน้าที่ไม่ถูกต้อง');
    }

    var editId = cleanText_(payload.id, 100);
    var username = cleanText_(payload.username, 40);
    var displayName = cleanText_(payload.displayName, 120);
    var password = String(payload.password || '').trim();

    if (!isValidStaffUsername_(username)) {
      throw createUserError_('ชื่อผู้ใช้ต้องมีความยาว 3–40 ตัวอักษร และห้ามมีช่องว่างหรืออักขระพิเศษ (< > " \' &)');
    }
    if (!displayName) {
      throw createUserError_('กรุณาระบุชื่อ-สกุล หรือเครดิตผู้บันทึกข้อมูล');
    }

    lock.waitLock(15000);
    var props = PropertiesService.getScriptProperties();
    var adminUser = ensureAdminUsername_(props);
    if (username.toLowerCase() === adminUser.toLowerCase()) {
      throw createUserError_('ไม่สามารถใช้ชื่อผู้ใช้เดียวกับผู้ดูแลระบบได้');
    }

    ensureStaffUsersInitialized_(props);
    var users = readStaffUsers_(props);
    for (var i = 0; i < users.length; i++) {
      if (String(users[i].username || '').toLowerCase() === username.toLowerCase() && users[i].id !== editId) {
        throw createUserError_('มีชื่อผู้ใช้ "' + username + '" อยู่ในระบบแล้ว');
      }
    }

    var nowIso = new Date().toISOString();
    if (editId) {
      var target = null;
      for (var j = 0; j < users.length; j++) {
        if (users[j].id === editId) {
          target = users[j];
          break;
        }
      }
      if (!target) {
        throw createUserError_('ไม่พบบัญชีเจ้าหน้าที่กรอกข้อมูลที่ต้องการแก้ไข');
      }
      if (password && (password.length < 6 || password.length > 64)) {
        throw createUserError_('รหัสผ่านต้องมีความยาวระหว่าง 6 ถึง 64 ตัวอักษร');
      }

      target.username = username;
      target.displayName = displayName;
      target.updatedAt = nowIso;
      if (password) {
        target.salt = Utilities.getUuid() + Utilities.getUuid();
        target.hash = computeSaltedSha256_(target.salt, password);
        target.tokenVersion = (Number(target.tokenVersion) || 1) + 1;
      }

      writeStaffUsers_(props, users);
      return {
        success: true,
        id: target.id,
        staffUsers: sanitizeStaffUsers_(users),
        message: password
          ? 'อัปเดตข้อมูลและเปลี่ยนรหัสผ่านของ "' + username + '" เรียบร้อยแล้ว'
          : 'อัปเดตข้อมูลบัญชีเจ้าหน้าที่ "' + username + '" เรียบร้อยแล้ว'
      };
    }

    if (users.length >= 30) {
      throw createUserError_('จำนวนบัญชีเจ้าหน้าที่ถึงขีดจำกัดสูงสุดของระบบแล้ว (30 บัญชี)');
    }
    if (password.length < 6 || password.length > 64) {
      throw createUserError_('กรุณากำหนดรหัสผ่านความยาวระหว่าง 6 ถึง 64 ตัวอักษร');
    }

    var salt = Utilities.getUuid() + Utilities.getUuid();
    var hash = computeSaltedSha256_(salt, password);
    var newId = Utilities.getUuid();
    users.unshift({
      id: newId,
      username: username,
      displayName: displayName,
      salt: salt,
      hash: hash,
      isActive: true,
      tokenVersion: 1,
      createdAt: nowIso,
      updatedAt: nowIso
    });
    writeStaffUsers_(props, users);

    return {
      success: true,
      id: newId,
      staffUsers: sanitizeStaffUsers_(users),
      message: 'สร้างบัญชีเจ้าหน้าที่กรอกข้อมูล "' + username + '" เรียบร้อยแล้ว'
    };
  } catch (err) {
    return handleAdminError_('saveStaffUser', err);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * เปิดหรือปิดการใช้งานบัญชีเจ้าหน้าที่กรอกข้อมูล (เฉพาะ ADMIN)
 */
function toggleStaffUserStatus(adminToken, staffId, isActive) {
  var lock = LockService.getScriptLock();
  try {
    requireAdminToken_(adminToken);
    var targetId = cleanText_(staffId, 100);
    if (!targetId) {
      throw createUserError_('ไม่พบรหัสบัญชีเจ้าหน้าที่ที่ต้องการปรับสถานะ');
    }

    lock.waitLock(15000);
    var props = PropertiesService.getScriptProperties();
    ensureStaffUsersInitialized_(props);
    var users = readStaffUsers_(props);
    var target = null;
    for (var i = 0; i < users.length; i++) {
      if (users[i].id === targetId) {
        target = users[i];
        break;
      }
    }
    if (!target) {
      throw createUserError_('ไม่พบบัญชีเจ้าหน้าที่กรอกข้อมูลที่ต้องการเปลี่ยนสถานะ');
    }

    target.isActive = Boolean(isActive);
    target.updatedAt = new Date().toISOString();
    if (!target.isActive) {
      target.tokenVersion = (Number(target.tokenVersion) || 1) + 1;
    }
    writeStaffUsers_(props, users);

    return {
      success: true,
      staffUsers: sanitizeStaffUsers_(users),
      message: target.isActive
        ? 'เปิดใช้งานบัญชี "' + target.username + '" เรียบร้อยแล้ว'
        : 'ปิดใช้งานบัญชี "' + target.username + '" และยกเลิกเซสชันที่ค้างอยู่แล้ว'
    };
  } catch (err) {
    return handleAdminError_('toggleStaffUserStatus', err);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * ลบบัญชีเจ้าหน้าที่กรอกข้อมูล (เฉพาะ ADMIN — ไม่ลบเอกสารเดิมที่เคยบันทึกไว้)
 */
function deleteStaffUser(adminToken, staffId) {
  var lock = LockService.getScriptLock();
  try {
    requireAdminToken_(adminToken);
    var targetId = cleanText_(staffId, 100);
    if (!targetId) {
      throw createUserError_('ไม่พบรหัสบัญชีเจ้าหน้าที่ที่ต้องการลบ');
    }

    lock.waitLock(15000);
    var props = PropertiesService.getScriptProperties();
    ensureStaffUsersInitialized_(props);
    var users = readStaffUsers_(props);
    var removed = null;
    var nextUsers = [];
    for (var i = 0; i < users.length; i++) {
      if (users[i].id === targetId) {
        removed = users[i];
      } else {
        nextUsers.push(users[i]);
      }
    }
    if (!removed) {
      throw createUserError_('ไม่พบบัญชีเจ้าหน้าที่กรอกข้อมูลที่ต้องการลบ');
    }

    writeStaffUsers_(props, nextUsers);
    return {
      success: true,
      staffUsers: sanitizeStaffUsers_(nextUsers),
      message: 'ลบบัญชีเจ้าหน้าที่ "' + removed.username + '" เรียบร้อยแล้ว (เอกสารเดิมที่บันทึกไว้ยังคงอยู่)'
    };
  } catch (err) {
    return handleAdminError_('deleteStaffUser', err);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * ============================================================================
 * 4. Public API (สำหรับผู้ใช้งานทั่วไปและครู — เรียกจาก google.script.run)
 * ============================================================================
 */

/**
 * ดึงข้อมูลเริ่มต้นสำหรับหน้าคลังเอกสาร
 * ส่งเฉพาะเอกสารที่เผยแพร่แล้วและไม่ถูกลบ พร้อมค่าตั้งค่าสาธารณะเท่านั้น
 */
function getPublicInitialData() {
  try {
    var ss = getSpreadsheet_();
    var settings = readPublicSettings_(ss);
    var allCategories = readAllCategories_(ss);
    var allDocs = readAllDocuments_(ss);

    var categoryMap = buildCategoryMap_(allCategories);
    var publishedDocs = [];
    var totalDownloadClicks = 0;

    for (var i = 0; i < allDocs.length; i++) {
      var d = allDocs[i];
      if (d.status === 'PUBLISHED' && !d.isDeleted) {
        totalDownloadClicks += d.downloadCount;
        publishedDocs.push(formatPublicDocument_(d, categoryMap));
      }
    }

    // เรียงลำดับจากเอกสารล่าสุดเป็นค่าเริ่มต้น
    publishedDocs.sort(sortByLatestPublished_);

    var activeCategories = [];
    for (var j = 0; j < allCategories.length; j++) {
      if (allCategories[j].isActive) {
        activeCategories.push({
          id: allCategories[j].id,
          name: allCategories[j].name
        });
      }
    }

    var managedYears = readAcademicYears_(ss);
    var publicYears = buildPublicAcademicYearsList_(managedYears, publishedDocs);

    return {
      success: true,
      settings: settings,
      categories: activeCategories,
      academicYears: publicYears,
      documents: publishedDocs,
      summary: {
        publishedDocumentsCount: publishedDocs.length,
        categoriesCount: activeCategories.length,
        totalDownloadClicks: totalDownloadClicks
      }
    };
  } catch (err) {
    Logger.log('getPublicInitialData error: ' + err.message);
    return {
      success: false,
      error: 'ไม่สามารถโหลดข้อมูลคลังเอกสารได้ กรุณาลองใหม่อีกครั้ง หรือติดต่อผู้ดูแลระบบ'
    };
  }
}

/**
 * บันทึกจำนวนครั้งที่กดดาวน์โหลด และตรวจสอบสถานะไฟล์จริงใน Google Drive
 */
function recordDownloadClick(docId) {
  var lock = LockService.getScriptLock();
  try {
    if (!docId || typeof docId !== 'string') {
      return { success: false, error: 'รหัสเอกสารไม่ถูกต้อง' };
    }

    lock.waitLock(15000);
    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_NAMES_.DOCUMENTS);
    if (!sheet) {
      return { success: false, error: 'ไม่พบฐานข้อมูลเอกสาร' };
    }

    var rowInfo = findRowById_(sheet, docId.trim());
    if (!rowInfo) {
      return { success: false, error: 'ไม่พบเอกสารที่ต้องการ หรือเอกสารถูกนำออกจากระบบแล้ว' };
    }

    var doc = mapRowToDocument_(rowInfo.values);
    if (doc.isDeleted || doc.status !== 'PUBLISHED') {
      return { success: false, error: 'เอกสารนี้ยังไม่ได้เผยแพร่หรือถูกปิดการเข้าถึงแล้ว' };
    }

    // ตรวจสอบการเข้าถึงไฟล์ใน Google Drive หากเป็นไฟล์ที่ระบบจัดเก็บ
    var warning = '';
    if (doc.attachmentType === 'FILE' && doc.fileId) {
      var fileCheck = checkDriveFileAccessible_(doc.fileId);
      if (!fileCheck.accessible) {
        return {
          success: false,
          error: fileCheck.message
        };
      }
    } else if (doc.attachmentType === 'URL') {
      if (!isSafeHttpsUrl_(doc.fileUrl)) {
        return {
          success: false,
          error: 'ลิงก์เอกสารไม่ปลอดภัยหรือไม่สามารถใช้งานได้ กรุณาแจ้งผู้ดูแลระบบ'
        };
      }
      warning = 'ไฟล์นี้อยู่บนลิงก์ภายนอก ระบบไม่สามารถควบคุมสิทธิ์การเข้าถึงของเจ้าของไฟล์ภายนอกได้';
    }

    // เพิ่มจำนวนครั้งที่กดดาวน์โหลดลงใน Google Sheets จริง
    var newCount = doc.downloadCount + 1;
    var countColIndex = DOCUMENT_HEADERS_.indexOf('downloadCount') + 1;
    sheet.getRange(rowInfo.rowNumber, countColIndex).setValue(newCount);
    SpreadsheetApp.flush();

    var linkMeta = buildDocumentLinkMeta_(doc);

    return {
      success: true,
      docId: doc.id,
      downloadCount: newCount,
      viewUrl: linkMeta.viewUrl,
      downloadUrl: linkMeta.downloadUrl,
      canDirectDownload: linkMeta.canDirectDownload,
      warning: warning
    };
  } catch (err) {
    Logger.log('recordDownloadClick error: ' + err.message);
    return {
      success: false,
      error: 'ไม่สามารถบันทึกการดาวน์โหลดได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง'
    };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * ============================================================================
 * 5. Admin API (ตรวจสอบ Session Token จาก Backend ทุกฟังก์ชัน)
 * ============================================================================
 */

/**
 * โหลดข้อมูลสำหรับหน้าจัดการ/บันทึกเอกสาร
 * - ADMIN: เห็นเอกสารทั้งหมด (รวมรายการที่ถูกลบ)
 * - STAFF: เห็นเฉพาะรายการปกติ (สำหรับตรวจสอบและเพิ่มเอกสารใหม่เท่านั้น)
 */
function getAdminDashboardData(adminToken) {
  try {
    var session = requireSessionToken_(adminToken);
    var isAdmin = session.role === 'ADMIN';
    var ss = getSpreadsheet_();
    var settings = readPublicSettings_(ss);
    var categories = readAllCategories_(ss);
    var documents = readAllDocuments_(ss);
    var categoryMap = buildCategoryMap_(categories);

    var formattedDocs = [];
    var publishedCount = 0;
    var draftCount = 0;
    var deletedCount = 0;
    var totalClicks = 0;

    for (var i = 0; i < documents.length; i++) {
      var d = documents[i];
      if (d.isDeleted) {
        deletedCount++;
        if (!isAdmin) continue;
      } else if (d.status === 'PUBLISHED') {
        publishedCount++;
        totalClicks += d.downloadCount;
      } else {
        draftCount++;
      }
      formattedDocs.push(formatAdminDocument_(d, categoryMap));
    }

    formattedDocs.sort(sortByLatestUpdated_);

    var academicYears = readAcademicYears_(ss);
    var staffUsers = [];
    if (isAdmin) {
      var props = PropertiesService.getScriptProperties();
      ensureStaffUsersInitialized_(props);
      staffUsers = sanitizeStaffUsers_(readStaffUsers_(props));
    }

    return {
      success: true,
      role: session.role,
      displayName: session.displayName,
      settings: settings,
      categories: categories,
      academicYears: academicYears,
      staffUsers: staffUsers,
      documents: formattedDocs,
      summary: {
        publishedDocumentsCount: publishedCount,
        draftDocumentsCount: draftCount,
        deletedDocumentsCount: isAdmin ? deletedCount : 0,
        categoriesCount: categories.filter(function(c) { return c.isActive; }).length,
        totalDownloadClicks: totalClicks
      }
    };
  } catch (err) {
    return handleAdminError_('getAdminDashboardData', err);
  }
}

/**
 * เพิ่มหรือแก้ไขเอกสาร (Create: ADMIN & STAFF / Update: เฉพาะ ADMIN เท่านั้น)
 */
function saveDocument(adminToken, payload) {
  var lock = LockService.getScriptLock();
  var newlyCreatedFileId = null;

  try {
    var session = requireSessionToken_(adminToken);
    if (!payload || typeof payload !== 'object') {
      throw createUserError_('ข้อมูลที่ส่งมาไม่ถูกต้อง');
    }

    var isEdit = Boolean(payload.id && String(payload.id).trim());
    if (isEdit && session.role !== 'ADMIN') {
      throw createForbiddenError_('สิทธิ์เจ้าหน้าที่กรอกข้อมูลสามารถเพิ่มเอกสารใหม่ได้เท่านั้น ไม่สามารถแก้ไขเอกสารเดิมได้');
    }

    var requestId = cleanText_(payload.requestId, 100);
    if (requestId && isDuplicateRequest_(requestId)) {
      return {
        success: false,
        duplicate: true,
        error: 'คำขอนี้ถูกประมวลผลไปแล้ว กรุณาตรวจสอบรายการเอกสารล่าสุด'
      };
    }

    lock.waitLock(15000);

    var ss = getSpreadsheet_();
    var docSheet = ss.getSheetByName(SHEET_NAMES_.DOCUMENTS);
    var settings = readPublicSettings_(ss);
    var categories = readAllCategories_(ss);

    var title = cleanText_(payload.title, 250);
    var categoryId = cleanText_(payload.categoryId, 100);
    var description = cleanText_(payload.description, 2000);
    var academicYear = cleanText_(payload.academicYear, 20);
    var status = cleanText_(payload.status, 20).toUpperCase() || 'DRAFT';
    var attachmentMode = cleanText_(payload.attachmentType, 20).toUpperCase();
    var recordedByInput = cleanText_(payload.recordedBy, 120);

    if (!title) {
      throw createUserError_('กรุณาระบุชื่อเอกสาร');
    }
    if (!categoryId || !categoryExists_(categories, categoryId)) {
      throw createUserError_('กรุณาเลือกหมวดหมู่เอกสารที่ถูกต้อง');
    }
    if (status !== 'DRAFT' && status !== 'PUBLISHED') {
      throw createUserError_('สถานะเอกสารต้องเป็น ฉบับร่าง หรือ เผยแพร่ เท่านั้น');
    }

    var nowIso = new Date().toISOString();
    var existingRow = null;
    var existingDoc = null;

    if (isEdit) {
      existingRow = findRowById_(docSheet, String(payload.id).trim());
      if (!existingRow) {
        throw createUserError_('ไม่พบเอกสารที่ต้องการแก้ไขในฐานข้อมูล');
      }
      existingDoc = mapRowToDocument_(existingRow.values);
      if (existingDoc.isDeleted) {
        throw createUserError_('ไม่สามารถแก้ไขเอกสารที่ถูกลบได้ กรุณากู้คืนเอกสารก่อน');
      }
    }

    var finalAttachmentType = existingDoc ? existingDoc.attachmentType : '';
    var finalFileId = existingDoc ? existingDoc.fileId : '';
    var finalFileName = existingDoc ? existingDoc.fileName : '';
    var finalFileUrl = existingDoc ? existingDoc.fileUrl : '';
    var finalMimeType = existingDoc ? existingDoc.mimeType : '';
    var finalFileSize = existingDoc ? existingDoc.fileSize : 0;
    var oldFileIdToArchive = null;
    var hasNewUpload = Boolean(payload.fileData && payload.fileData.base64Data);
    var externalUrl = cleanText_(payload.externalUrl, 2000);

    if (attachmentMode === 'FILE' && hasNewUpload) {
      var uploaded = uploadFileToDrive_(payload.fileData, settings.maxFileSizeMb);
      newlyCreatedFileId = uploaded.fileId;
      applyDriveSharingPolicy_(uploaded.fileId, status);

      if (existingDoc && existingDoc.attachmentType === 'FILE' && existingDoc.fileId) {
        oldFileIdToArchive = existingDoc.fileId;
      }

      finalAttachmentType = 'FILE';
      finalFileId = uploaded.fileId;
      finalFileName = uploaded.fileName;
      finalFileUrl = uploaded.fileUrl;
      finalMimeType = uploaded.mimeType;
      finalFileSize = uploaded.fileSize;
    } else if (attachmentMode === 'URL' && externalUrl) {
      if (!isSafeHttpsUrl_(externalUrl)) {
        throw createUserError_('กรุณาระบุลิงก์เอกสารที่ขึ้นต้นด้วย https:// และเป็น URL ที่ถูกต้องปลอดภัย');
      }
      var parsedExternal = parseExternalUrlMeta_(externalUrl);
      if (existingDoc && existingDoc.attachmentType === 'FILE' && existingDoc.fileId) {
        oldFileIdToArchive = existingDoc.fileId;
      }

      finalAttachmentType = 'URL';
      finalFileId = parsedExternal.driveFileId;
      finalFileName = parsedExternal.displayName;
      finalFileUrl = externalUrl;
      finalMimeType = parsedExternal.mimeType;
      finalFileSize = 0;
    } else if (isEdit && existingDoc) {
      if (existingDoc.attachmentType === 'FILE' && existingDoc.fileId && existingDoc.status !== status) {
        applyDriveSharingPolicy_(existingDoc.fileId, status);
      }
    } else {
      throw createUserError_('กรุณาอัปโหลดไฟล์เอกสาร หรือระบุลิงก์เอกสาร (HTTPS)');
    }

    var docId = isEdit ? existingDoc.id : Utilities.getUuid();
    var createdAt = isEdit ? existingDoc.createdAt : nowIso;
    var publishedAt = isEdit ? existingDoc.publishedAt : '';
    if (status === 'PUBLISHED' && !publishedAt) {
      publishedAt = nowIso;
    }
    var publisher = isEdit
      ? (recordedByInput || existingDoc.publisher || session.displayName)
      : (recordedByInput || session.displayName);
    var downloadCount = isEdit ? existingDoc.downloadCount : 0;

    var rowValues = [
      docId,
      sanitizeSheetCell_(title),
      categoryId,
      sanitizeSheetCell_(description),
      sanitizeSheetCell_(academicYear),
      finalAttachmentType,
      finalFileId,
      sanitizeSheetCell_(finalFileName),
      sanitizeSheetCell_(finalFileUrl),
      finalMimeType,
      finalFileSize,
      sanitizeSheetCell_(publisher),
      status,
      downloadCount,
      createdAt,
      nowIso,
      publishedAt,
      false,
      ''
    ];

    if (isEdit) {
      docSheet.getRange(existingRow.rowNumber, 1, 1, DOCUMENT_HEADERS_.length).setValues([rowValues]);
    } else {
      docSheet.appendRow(rowValues);
    }
    SpreadsheetApp.flush();

    if (oldFileIdToArchive && oldFileIdToArchive !== finalFileId) {
      safelyRevokeAndTrashOldFile_(oldFileIdToArchive);
    }

    if (requestId) {
      markRequestProcessed_(requestId);
    }

    return {
      success: true,
      id: docId,
      message: isEdit ? 'บันทึกการแก้ไขเอกสารเรียบร้อยแล้ว' : 'เพิ่มเอกสารใหม่เรียบร้อยแล้ว'
    };
  } catch (err) {
    if (newlyCreatedFileId) {
      safelyRevokeAndTrashOldFile_(newlyCreatedFileId);
    }
    return handleAdminError_('saveDocument', err);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * นำเข้าเอกสารเป็นชุด (Bulk Import จากไฟล์แม่แบบ CSV — รองรับทั้ง ADMIN และ STAFF)
 * ตรวจสอบความถูกต้องทุกแถวฝั่ง Backend และเขียนลงชีต DOCUMENTS แบบ Batch ในครั้งเดียว
 */
function bulkImportDocuments(adminToken, payload) {
  var lock = LockService.getScriptLock();
  try {
    var session = requireSessionToken_(adminToken);
    if (!payload || typeof payload !== 'object' || !Array.isArray(payload.items)) {
      throw createUserError_('ข้อมูลสำหรับนำเข้าเอกสารเป็นชุดไม่ถูกต้อง');
    }

    var requestId = cleanText_(payload.requestId, 100);
    if (requestId && isDuplicateRequest_(requestId)) {
      return {
        success: false,
        duplicate: true,
        error: 'คำขอนำเข้าชุดนี้ถูกประมวลผลไปแล้ว กรุณาตรวจสอบรายการเอกสารล่าสุด'
      };
    }

    var items = payload.items;
    if (items.length === 0) {
      throw createUserError_('ไม่พบรายการเอกสารสำหรับนำเข้า');
    }
    if (items.length > 200) {
      throw createUserError_('สามารถนำเข้าได้สูงสุดครั้งละ 200 รายการ กรุณาแบ่งไฟล์เป็นชุดย่อย');
    }

    lock.waitLock(20000);

    var ss = getSpreadsheet_();
    var docSheet = ss.getSheetByName(SHEET_NAMES_.DOCUMENTS);
    if (!docSheet) {
      throw createUserError_('ไม่พบชีตฐานข้อมูลเอกสาร กรุณารันฟังก์ชัน setupSystem ก่อน');
    }

    var categories = readAllCategories_(ss);
    var catById = {};
    var catByName = {};
    for (var c = 0; c < categories.length; c++) {
      catById[categories[c].id] = categories[c];
      catByName[String(categories[c].name || '').trim().toLowerCase()] = categories[c];
    }

    var nowIso = new Date().toISOString();
    var rowsToAppend = [];
    var rowErrors = [];

    for (var i = 0; i < items.length; i++) {
      var raw = items[i] || {};
      var rowNum = Number(raw.rowNumber) || (i + 2);
      var title = cleanText_(raw.title, 250);
      var catInput = cleanText_(raw.categoryNameOrId || raw.categoryId || raw.categoryName, 120);
      var externalUrl = cleanText_(raw.externalUrl || raw.fileUrl, 2000);
      var academicYear = cleanText_(raw.academicYear, 20);
      var description = cleanText_(raw.description, 2000);
      var rawStatus = cleanText_(raw.status, 30);
      var recordedByInput = cleanText_(raw.recordedBy || raw.publisher, 120);

      if (!title) {
        rowErrors.push({ rowNumber: rowNum, message: 'ไม่ได้ระบุชื่อเอกสาร' });
        continue;
      }

      var matchedCat = catById[catInput] || catByName[catInput.toLowerCase()] || null;
      if (!matchedCat) {
        rowErrors.push({ rowNumber: rowNum, message: 'ไม่พบหมวดหมู่ "' + (catInput || '-') + '" ในระบบ' });
        continue;
      }

      if (!externalUrl || !isSafeHttpsUrl_(externalUrl)) {
        rowErrors.push({ rowNumber: rowNum, message: 'ลิงก์เอกสารต้องขึ้นต้นด้วย https:// และเป็น URL ที่ปลอดภัย' });
        continue;
      }

      if (academicYear && !isValidAcademicYear_(academicYear)) {
        rowErrors.push({ rowNumber: rowNum, message: 'ปีการศึกษา "' + academicYear + '" ต้องเป็น พ.ศ. 4 หลัก (2500–2699)' });
        continue;
      }

      var upperStatus = rawStatus.toUpperCase();
      var finalStatus = (upperStatus === 'PUBLISHED' || rawStatus === 'เผยแพร่') ? 'PUBLISHED' : 'DRAFT';
      var parsedExternal = parseExternalUrlMeta_(externalUrl);
      var publisher = recordedByInput || session.displayName || 'ผู้ดูแลระบบ';
      var docId = Utilities.getUuid();

      rowsToAppend.push([
        docId,
        sanitizeSheetCell_(title),
        matchedCat.id,
        sanitizeSheetCell_(description),
        sanitizeSheetCell_(academicYear),
        'URL',
        parsedExternal.driveFileId,
        sanitizeSheetCell_(parsedExternal.displayName),
        sanitizeSheetCell_(externalUrl),
        parsedExternal.mimeType,
        0,
        sanitizeSheetCell_(publisher),
        finalStatus,
        0,
        nowIso,
        nowIso,
        finalStatus === 'PUBLISHED' ? nowIso : '',
        false,
        ''
      ]);
    }

    if (rowsToAppend.length === 0) {
      return {
        success: false,
        importedCount: 0,
        skippedCount: rowErrors.length,
        errors: rowErrors.slice(0, 50),
        error: 'ไม่มีรายการที่ผ่านการตรวจสอบสำหรับนำเข้า กรุณาแก้ไขข้อมูลในไฟล์ CSV แล้วลองใหม่'
      };
    }

    var startRow = docSheet.getLastRow() + 1;
    docSheet.getRange(startRow, 1, rowsToAppend.length, DOCUMENT_HEADERS_.length).setValues(rowsToAppend);
    SpreadsheetApp.flush();

    if (requestId) {
      markRequestProcessed_(requestId);
    }

    return {
      success: true,
      importedCount: rowsToAppend.length,
      skippedCount: rowErrors.length,
      errors: rowErrors.slice(0, 50),
      message: rowErrors.length > 0
        ? 'นำเข้าเอกสารสำเร็จ ' + rowsToAppend.length + ' รายการ (ข้ามรายการที่ไม่สมบูรณ์ ' + rowErrors.length + ' แถว)'
        : 'นำเข้าเอกสารเป็นชุดสำเร็จทั้งหมด ' + rowsToAppend.length + ' รายการ'
    };
  } catch (err) {
    return handleAdminError_('bulkImportDocuments', err);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * เปิดหรือปิดการเผยแพร่เอกสาร (DRAFT <-> PUBLISHED)
 */
function toggleDocumentStatus(adminToken, docId, targetStatus) {
  var lock = LockService.getScriptLock();
  try {
    requireAdminToken_(adminToken);
    var nextStatus = cleanText_(targetStatus, 20).toUpperCase();
    if (nextStatus !== 'DRAFT' && nextStatus !== 'PUBLISHED') {
      throw createUserError_('สถานะที่ระบุไม่ถูกต้อง');
    }

    lock.waitLock(15000);
    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_NAMES_.DOCUMENTS);
    var rowInfo = findRowById_(sheet, cleanText_(docId, 100));
    if (!rowInfo) {
      throw createUserError_('ไม่พบเอกสารที่ต้องการเปลี่ยนสถานะ');
    }

    var doc = mapRowToDocument_(rowInfo.values);
    if (doc.isDeleted) {
      throw createUserError_('ไม่สามารถเปลี่ยนสถานะเอกสารที่ถูกลบได้ กรุณากู้คืนก่อน');
    }

    if (doc.attachmentType === 'FILE' && doc.fileId) {
      applyDriveSharingPolicy_(doc.fileId, nextStatus);
    }

    var nowIso = new Date().toISOString();
    var publishedAt = doc.publishedAt;
    if (nextStatus === 'PUBLISHED' && !publishedAt) {
      publishedAt = nowIso;
    }

    var statusCol = DOCUMENT_HEADERS_.indexOf('status') + 1;
    var updatedCol = DOCUMENT_HEADERS_.indexOf('updatedAt') + 1;
    var publishedCol = DOCUMENT_HEADERS_.indexOf('publishedAt') + 1;

    sheet.getRange(rowInfo.rowNumber, statusCol).setValue(nextStatus);
    sheet.getRange(rowInfo.rowNumber, updatedCol).setValue(nowIso);
    sheet.getRange(rowInfo.rowNumber, publishedCol).setValue(publishedAt);
    SpreadsheetApp.flush();

    return {
      success: true,
      message: nextStatus === 'PUBLISHED'
        ? 'เผยแพร่เอกสารเรียบร้อยแล้ว'
        : 'ปรับสถานะเป็นฉบับร่างและยกเลิกการเผยแพร่แล้ว'
    };
  } catch (err) {
    return handleAdminError_('toggleDocumentStatus', err);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * ลบเอกสารแบบ Soft Delete
 */
function softDeleteDocument(adminToken, docId) {
  var lock = LockService.getScriptLock();
  try {
    requireAdminToken_(adminToken);
    lock.waitLock(15000);

    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_NAMES_.DOCUMENTS);
    var rowInfo = findRowById_(sheet, cleanText_(docId, 100));
    if (!rowInfo) {
      throw createUserError_('ไม่พบเอกสารที่ต้องการลบ');
    }

    var doc = mapRowToDocument_(rowInfo.values);
    if (doc.isDeleted) {
      return { success: true, message: 'เอกสารถูกย้ายไปรายการที่ถูกลบแล้ว' };
    }

    if (doc.attachmentType === 'FILE' && doc.fileId) {
      revokeDriveSharing_(doc.fileId);
    }

    var nowIso = new Date().toISOString();
    var updatedCol = DOCUMENT_HEADERS_.indexOf('updatedAt') + 1;
    var isDeletedCol = DOCUMENT_HEADERS_.indexOf('isDeleted') + 1;
    var deletedAtCol = DOCUMENT_HEADERS_.indexOf('deletedAt') + 1;

    sheet.getRange(rowInfo.rowNumber, updatedCol).setValue(nowIso);
    sheet.getRange(rowInfo.rowNumber, isDeletedCol).setValue(true);
    sheet.getRange(rowInfo.rowNumber, deletedAtCol).setValue(nowIso);
    SpreadsheetApp.flush();

    return {
      success: true,
      message: 'ลบเอกสารเรียบร้อยแล้ว (สามารถกู้คืนได้จากรายการที่ถูกลบ)'
    };
  } catch (err) {
    return handleAdminError_('softDeleteDocument', err);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * กู้คืนเอกสารที่ถูกลบ โดยกำหนดสถานะกลับมาเป็นฉบับร่าง (DRAFT)
 */
function restoreDocument(adminToken, docId) {
  var lock = LockService.getScriptLock();
  try {
    requireAdminToken_(adminToken);
    lock.waitLock(15000);

    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_NAMES_.DOCUMENTS);
    var rowInfo = findRowById_(sheet, cleanText_(docId, 100));
    if (!rowInfo) {
      throw createUserError_('ไม่พบเอกสารที่ต้องการกู้คืน');
    }

    var doc = mapRowToDocument_(rowInfo.values);
    if (doc.attachmentType === 'FILE' && doc.fileId) {
      revokeDriveSharing_(doc.fileId);
    }

    var nowIso = new Date().toISOString();
    var statusCol = DOCUMENT_HEADERS_.indexOf('status') + 1;
    var updatedCol = DOCUMENT_HEADERS_.indexOf('updatedAt') + 1;
    var isDeletedCol = DOCUMENT_HEADERS_.indexOf('isDeleted') + 1;
    var deletedAtCol = DOCUMENT_HEADERS_.indexOf('deletedAt') + 1;

    sheet.getRange(rowInfo.rowNumber, statusCol).setValue('DRAFT');
    sheet.getRange(rowInfo.rowNumber, updatedCol).setValue(nowIso);
    sheet.getRange(rowInfo.rowNumber, isDeletedCol).setValue(false);
    sheet.getRange(rowInfo.rowNumber, deletedAtCol).setValue('');
    SpreadsheetApp.flush();

    return {
      success: true,
      message: 'กู้คืนเอกสารเป็นฉบับร่างเรียบร้อยแล้ว กรุณาตรวจสอบก่อนเผยแพร่อีกครั้ง'
    };
  } catch (err) {
    return handleAdminError_('restoreDocument', err);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * เพิ่มหรือแก้ไขหมวดหมู่เอกสาร
 */
function saveCategory(adminToken, payload) {
  var lock = LockService.getScriptLock();
  try {
    requireAdminToken_(adminToken);
    if (!payload || typeof payload !== 'object') {
      throw createUserError_('ข้อมูลหมวดหมู่ไม่ถูกต้อง');
    }

    var name = cleanText_(payload.name, 120);
    if (!name) {
      throw createUserError_('กรุณาระบุชื่อหมวดหมู่');
    }

    lock.waitLock(15000);
    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_NAMES_.CATEGORIES);
    var categories = readAllCategories_(ss);
    var editId = cleanText_(payload.id, 100);
    var normalizedName = name.toLowerCase();

    for (var i = 0; i < categories.length; i++) {
      if (categories[i].name.toLowerCase() === normalizedName && categories[i].id !== editId) {
        throw createUserError_('มีชื่อหมวดหมู่นี้อยู่ในระบบแล้ว');
      }
    }

    var nowIso = new Date().toISOString();
    if (editId) {
      var rowInfo = findRowById_(sheet, editId);
      if (!rowInfo) {
        throw createUserError_('ไม่พบหมวดหมู่ที่ต้องการแก้ไข');
      }
      sheet.getRange(rowInfo.rowNumber, 2).setValue(sanitizeSheetCell_(name));
      sheet.getRange(rowInfo.rowNumber, 5).setValue(nowIso);
      SpreadsheetApp.flush();
      return { success: true, message: 'แก้ไขชื่อหมวดหมู่เรียบร้อยแล้ว' };
    } else {
      var newId = Utilities.getUuid();
      sheet.appendRow([newId, sanitizeSheetCell_(name), true, nowIso, nowIso]);
      SpreadsheetApp.flush();
      return { success: true, id: newId, message: 'เพิ่มหมวดหมู่ใหม่เรียบร้อยแล้ว' };
    }
  } catch (err) {
    return handleAdminError_('saveCategory', err);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * เปิดหรือปิดการใช้งานหมวดหมู่ (ไม่ลบข้อมูลเอกสารเดิมที่ใช้หมวดหมู่นี้)
 */
function toggleCategoryStatus(adminToken, categoryId, isActive) {
  var lock = LockService.getScriptLock();
  try {
    requireAdminToken_(adminToken);
    lock.waitLock(15000);

    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_NAMES_.CATEGORIES);
    var rowInfo = findRowById_(sheet, cleanText_(categoryId, 100));
    if (!rowInfo) {
      throw createUserError_('ไม่พบหมวดหมู่ที่ต้องการเปลี่ยนสถานะ');
    }

    var activeBool = Boolean(isActive);
    sheet.getRange(rowInfo.rowNumber, 3).setValue(activeBool);
    sheet.getRange(rowInfo.rowNumber, 5).setValue(new Date().toISOString());
    SpreadsheetApp.flush();

    return {
      success: true,
      message: activeBool ? 'เปิดใช้งานหมวดหมู่แล้ว' : 'ปิดใช้งานหมวดหมู่แล้ว (เอกสารเดิมยังคงอยู่)'
    };
  } catch (err) {
    return handleAdminError_('toggleCategoryStatus', err);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * เพิ่มปีการศึกษาใหม่ (เก็บในชีต SETTINGS คีย์ academicYears)
 */
function saveAcademicYear(adminToken, payload) {
  var lock = LockService.getScriptLock();
  try {
    requireAdminToken_(adminToken);
    if (!payload || typeof payload !== 'object') {
      throw createUserError_('ข้อมูลปีการศึกษาไม่ถูกต้อง');
    }

    var yearStr = cleanText_(payload.year, 10);
    if (!isValidAcademicYear_(yearStr)) {
      throw createUserError_('กรุณาระบุปีการศึกษาเป็นตัวเลข พ.ศ. 4 หลัก (ตั้งแต่ 2500 ถึง 2699)');
    }

    lock.waitLock(15000);
    var ss = getSpreadsheet_();
    var years = readAcademicYears_(ss);
    for (var i = 0; i < years.length; i++) {
      if (years[i].year === yearStr) {
        throw createUserError_('มีปีการศึกษา ' + yearStr + ' อยู่ในระบบแล้ว');
      }
    }

    years.push({ year: yearStr, isActive: true });
    years.sort(function(a, b) { return Number(b.year) - Number(a.year); });
    writeAcademicYears_(ss, years);

    return {
      success: true,
      year: yearStr,
      academicYears: years,
      message: 'เพิ่มปีการศึกษา ' + yearStr + ' เรียบร้อยแล้ว'
    };
  } catch (err) {
    return handleAdminError_('saveAcademicYear', err);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * เปิดหรือปิดการใช้งานปีการศึกษา (ไม่ลบเอกสารเดิมที่ใช้ปีการศึกษานี้)
 */
function toggleAcademicYearStatus(adminToken, year, isActive) {
  var lock = LockService.getScriptLock();
  try {
    requireAdminToken_(adminToken);
    var yearStr = cleanText_(year, 10);
    if (!yearStr) {
      throw createUserError_('กรุณาระบุปีการศึกษาที่ต้องการปรับสถานะ');
    }

    lock.waitLock(15000);
    var ss = getSpreadsheet_();
    var years = readAcademicYears_(ss);
    var found = false;
    var activeBool = Boolean(isActive);
    for (var i = 0; i < years.length; i++) {
      if (years[i].year === yearStr) {
        years[i].isActive = activeBool;
        found = true;
        break;
      }
    }
    if (!found) {
      throw createUserError_('ไม่พบปีการศึกษาที่ต้องการเปลี่ยนสถานะ');
    }

    writeAcademicYears_(ss, years);
    return {
      success: true,
      academicYears: years,
      message: activeBool
        ? 'เปิดใช้งานปีการศึกษา ' + yearStr + ' แล้ว'
        : 'ปิดใช้งานปีการศึกษา ' + yearStr + ' แล้ว (เอกสารเดิมยังคงอยู่)'
    };
  } catch (err) {
    return handleAdminError_('toggleAcademicYearStatus', err);
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * Export ข้อมูลเอกสารเป็น CSV (UTF-8 BOM, ป้องกัน Formula Injection) — เฉพาะผู้ดูแลระบบ
 */
function exportDocumentsCsv(adminToken) {
  try {
    requireAdminToken_(adminToken);
    var ss = getSpreadsheet_();
    var categories = readAllCategories_(ss);
    var categoryMap = buildCategoryMap_(categories);
    var docs = readAllDocuments_(ss);

    var headers = [
      'รหัสเอกสาร',
      'ชื่อเอกสาร',
      'หมวดหมู่',
      'รายละเอียด',
      'ปีการศึกษา',
      'รูปแบบไฟล์',
      'รหัสไฟล์ Google Drive',
      'ชื่อไฟล์',
      'ลิงก์เอกสาร',
      'ประเภทไฟล์ (MIME)',
      'ขนาดไฟล์ (ไบต์)',
      'ผู้บันทึก',
      'สถานะ',
      'จำนวนครั้งที่กดดาวน์โหลด',
      'วันที่สร้าง',
      'วันที่แก้ไขล่าสุด',
      'วันที่เผยแพร่',
      'สถานะการลบ',
      'วันที่ลบ'
    ];

    var lines = [headers.map(escapeCsvCell_).join(',')];

    for (var i = 0; i < docs.length; i++) {
      var d = docs[i];
      var row = [
        d.id,
        d.title,
        categoryMap[d.categoryId] || 'ไม่ระบุหมวดหมู่',
        d.description,
        d.academicYear,
        d.attachmentType,
        d.fileId,
        d.fileName,
        d.fileUrl,
        d.mimeType,
        d.fileSize,
        d.publisher,
        d.status === 'PUBLISHED' ? 'เผยแพร่' : 'ฉบับร่าง',
        d.downloadCount,
        d.createdAt,
        d.updatedAt,
        d.publishedAt,
        d.isDeleted ? 'ถูกลบ' : 'ปกติ',
        d.deletedAt
      ];
      lines.push(row.map(escapeCsvCell_).join(','));
    }

    var dateStamp = Utilities.formatDate(new Date(), APP_CONFIG.TIMEZONE, 'yyyy-MM-dd');
    return {
      success: true,
      filename: 'academic_documents_' + dateStamp + '.csv',
      mimeType: 'text/csv;charset=utf-8;',
      content: '\uFEFF' + lines.join('\r\n'),
      notice: 'ไฟล์ CSV นี้เป็นการส่งออกข้อมูลรายการเอกสาร (Metadata) ไม่ใช่การสำรองไฟล์แนบใน Google Drive'
    };
  } catch (err) {
    return handleAdminError_('exportDocumentsCsv', err);
  }
}

/**
 * Export ข้อมูลสำรองเป็น JSON (ไม่รวมข้อมูลลับหรือข้อมูลยืนยันตัวตน) — เฉพาะผู้ดูแลระบบ
 */
function exportBackupJson(adminToken) {
  try {
    requireAdminToken_(adminToken);
    var ss = getSpreadsheet_();
    var settings = readPublicSettings_(ss);
    var categories = readAllCategories_(ss);
    var academicYears = readAcademicYears_(ss);
    var docs = readAllDocuments_(ss);

    var backupPayload = {
      exportedAt: new Date().toISOString(),
      timezone: APP_CONFIG.TIMEZONE,
      notice: 'ไฟล์ JSON นี้เป็นการส่งออกข้อมูลรายการเอกสาร หมวดหมู่ ปีการศึกษา และการตั้งค่าสาธารณะเท่านั้น ไม่ได้รวมเนื้อหาไฟล์แนบจริงใน Google Drive',
      settings: settings,
      categories: categories,
      academicYears: academicYears,
      documents: docs
    };

    var dateStamp = Utilities.formatDate(new Date(), APP_CONFIG.TIMEZONE, 'yyyy-MM-dd');
    return {
      success: true,
      filename: 'academic_backup_' + dateStamp + '.json',
      mimeType: 'application/json;charset=utf-8;',
      content: JSON.stringify(backupPayload, null, 2),
      notice: backupPayload.notice
    };
  } catch (err) {
    return handleAdminError_('exportBackupJson', err);
  }
}

/**
 * ============================================================================
 * 6. Private Helper Functions (ลงท้ายด้วย _ ไม่สามารถเรียกตรงจาก Frontend ได้)
 * ============================================================================
 */

function computeConfigAdminFingerprint_(username, passcode) {
  return computeSaltedSha256_('ADC_CONFIG_FP_V1', String(username || '').trim().toLowerCase() + ':' + String(passcode || '').trim());
}

function ensureAdminCredentialsSynced_(props) {
  var defaultUser = String(APP_CONFIG.DEFAULT_ADMIN_USERNAME || 'admin2').trim();
  var defaultPass = String(APP_CONFIG.DEFAULT_ADMIN_PASSCODE || '212224236').trim();
  var expectedFp = computeConfigAdminFingerprint_(defaultUser, defaultPass);

  var existingUser = String(props.getProperty(PROP_KEYS_.ADMIN_USERNAME) || '').trim();
  var existingHash = props.getProperty(PROP_KEYS_.PASSCODE_HASH);
  var existingSalt = props.getProperty(PROP_KEYS_.PASSCODE_SALT);
  var isCustomPass = props.getProperty(PROP_KEYS_.PASSCODE_CUSTOM) === '1';
  var storedFp = String(props.getProperty(PROP_KEYS_.CONFIG_ADMIN_FINGERPRINT) || '').trim();

  if (!existingHash || !existingSalt || (!isCustomPass && storedFp !== expectedFp)) {
    props.setProperty(PROP_KEYS_.ADMIN_USERNAME, defaultUser);
    props.setProperty(PROP_KEYS_.CONFIG_ADMIN_FINGERPRINT, expectedFp);
    storeNewPasscodeHash_(props, defaultPass);
    return true;
  }

  if (!existingUser) {
    props.setProperty(PROP_KEYS_.ADMIN_USERNAME, defaultUser);
  }
  return false;
}

function ensureAdminUsername_(props) {
  var existingUser = String(props.getProperty(PROP_KEYS_.ADMIN_USERNAME) || '').trim();
  if (existingUser) {
    return existingUser;
  }
  var defaultUser = String(APP_CONFIG.DEFAULT_ADMIN_USERNAME || 'admin2').trim();
  props.setProperty(PROP_KEYS_.ADMIN_USERNAME, defaultUser);
  return defaultUser;
}

function ensureAdminPasscodeHash_(props) {
  return ensureAdminCredentialsSynced_(props);
}

function isValidStaffUsername_(username) {
  var clean = String(username || '').trim();
  if (clean.length < 3 || clean.length > 40) return false;
  if (/[\s<>"'&]/.test(clean)) return false;
  return true;
}

function ensureStaffUsersInitialized_(props) {
  var existingRaw = props.getProperty(PROP_KEYS_.STAFF_USERS_JSON);
  if (existingRaw !== null && existingRaw !== undefined && String(existingRaw).trim() !== '') {
    return false;
  }
  var nowIso = new Date().toISOString();
  var salt = Utilities.getUuid() + Utilities.getUuid();
  var defaultPass = String(APP_CONFIG.DEFAULT_STAFF_PASSCODE || '223344');
  var seedUsers = [
    {
      id: Utilities.getUuid(),
      username: String(APP_CONFIG.DEFAULT_STAFF_USERNAME || 'staff1').trim(),
      displayName: String(APP_CONFIG.DEFAULT_STAFF_DISPLAY_NAME || 'เจ้าหน้าที่กรอกข้อมูล 1').trim(),
      salt: salt,
      hash: computeSaltedSha256_(salt, defaultPass),
      isActive: true,
      tokenVersion: 1,
      createdAt: nowIso,
      updatedAt: nowIso
    }
  ];
  writeStaffUsers_(props, seedUsers);
  return true;
}

function readStaffUsers_(props) {
  var raw = props.getProperty(PROP_KEYS_.STAFF_USERS_JSON);
  if (!raw) return [];
  try {
    var parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function writeStaffUsers_(props, users) {
  var serialized = JSON.stringify(users || []);
  if (serialized.length > 8500) {
    throw createUserError_('ข้อมูลบัญชีเจ้าหน้าที่เกินความจุที่จัดเก็บได้ กรุณาลบบัญชีที่ไม่ได้ใช้งานก่อนเพิ่มใหม่');
  }
  props.setProperty(PROP_KEYS_.STAFF_USERS_JSON, serialized);
}

function sanitizeStaffUsers_(users) {
  var out = [];
  for (var i = 0; i < (users || []).length; i++) {
    var u = users[i];
    out.push({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      isActive: Boolean(u.isActive),
      createdAt: u.createdAt || '',
      updatedAt: u.updatedAt || ''
    });
  }
  return out;
}

function storeNewPasscodeHash_(props, plainPasscode) {
  var salt = Utilities.getUuid() + Utilities.getUuid();
  var hash = computeSaltedSha256_(salt, plainPasscode);
  var nextVersion = String((parseInt(props.getProperty(PROP_KEYS_.TOKEN_VERSION) || '0', 10) || 0) + 1);
  props.setProperties({
    ADC_ADMIN_PASSCODE_SALT: salt,
    ADC_ADMIN_PASSCODE_HASH: hash,
    ADC_ADMIN_TOKEN_VERSION: nextVersion
  });
}

function computeSaltedSha256_(salt, value) {
  var raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    salt + ':' + value,
    Utilities.Charset.UTF_8
  );
  return raw.map(function(b) {
    var v = b < 0 ? b + 256 : b;
    return ('0' + v.toString(16)).slice(-2);
  }).join('');
}

function constantTimeEqual_(a, b) {
  var strA = String(a || '');
  var strB = String(b || '');
  if (strA.length !== strB.length) return false;
  var diff = 0;
  for (var i = 0; i < strA.length; i++) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

function verifyAdminPasscode_(props, plainPasscode) {
  var salt = props.getProperty(PROP_KEYS_.PASSCODE_SALT) || '';
  var expectedHash = props.getProperty(PROP_KEYS_.PASSCODE_HASH) || '';
  if (!salt || !expectedHash) return false;
  var actualHash = computeSaltedSha256_(salt, plainPasscode);
  return constantTimeEqual_(actualHash, expectedHash);
}

function issueSessionToken_(props, role, displayName, staffMeta) {
  var resolvedRole = role === 'STAFF' ? 'STAFF' : 'ADMIN';
  var version = resolvedRole === 'STAFF' && staffMeta
    ? String(staffMeta.tokenVersion || '1')
    : (props.getProperty(PROP_KEYS_.TOKEN_VERSION) || '1');
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var ttl = Math.min(21600, Math.max(300, Number(APP_CONFIG.ADMIN_SESSION_TTL_SECONDS) || 7200));
  var payload = JSON.stringify({
    role: resolvedRole,
    staffId: resolvedRole === 'STAFF' && staffMeta ? staffMeta.staffId : '',
    username: resolvedRole === 'STAFF' && staffMeta ? staffMeta.username : '',
    displayName: cleanText_(displayName, 120) || (resolvedRole === 'STAFF' ? 'เจ้าหน้าที่กรอกข้อมูล' : 'ผู้ดูแลระบบ (Admin)'),
    version: version
  });
  CacheService.getScriptCache().put('ADMIN_TOK_' + token, payload, ttl);
  return token;
}

function requireSessionToken_(token) {
  var cleanToken = cleanText_(token, 200);
  if (!cleanToken) {
    throw createUnauthorizedError_('กรุณาเข้าสู่ระบบก่อนดำเนินการ');
  }
  var raw = CacheService.getScriptCache().get('ADMIN_TOK_' + cleanToken);
  if (!raw) {
    throw createUnauthorizedError_('เซสชันหมดอายุหรือถูกยกเลิกแล้ว กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
  }
  var parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    parsed = { role: 'ADMIN', displayName: 'ผู้ดูแลระบบ (Admin)', version: String(raw) };
  }
  var role = parsed && parsed.role === 'STAFF' ? 'STAFF' : 'ADMIN';
  var props = PropertiesService.getScriptProperties();

  if (role === 'STAFF') {
    var staffId = String((parsed && parsed.staffId) || '').trim();
    if (!staffId) {
      throw createUnauthorizedError_('เซสชันเจ้าหน้าที่ไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
    }
    var staffList = readStaffUsers_(props);
    var matched = null;
    for (var i = 0; i < staffList.length; i++) {
      if (staffList[i].id === staffId) {
        matched = staffList[i];
        break;
      }
    }
    if (!matched || !matched.isActive || String(matched.tokenVersion || '1') !== String(parsed.version || '')) {
      throw createUnauthorizedError_('เซสชันหมดอายุหรือบัญชีถูกปรับเปลี่ยนสิทธิ์แล้ว กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
    }
    return {
      role: 'STAFF',
      staffId: matched.id,
      username: matched.username,
      displayName: cleanText_(matched.displayName, 120) || matched.username
    };
  }

  var expectedVersion = props.getProperty(PROP_KEYS_.TOKEN_VERSION) || '1';
  if (!parsed || String(parsed.version || '') !== expectedVersion) {
    throw createUnauthorizedError_('เซสชันหมดอายุหรือถูกยกเลิกแล้ว กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
  }
  return {
    role: 'ADMIN',
    displayName: cleanText_(parsed.displayName, 120) || 'ผู้ดูแลระบบ (Admin)'
  };
}

function requireAdminToken_(adminToken) {
  var session = requireSessionToken_(adminToken);
  if (session.role !== 'ADMIN') {
    throw createForbiddenError_('การดำเนินการนี้สงวนสิทธิ์เฉพาะผู้ดูแลระบบ (Admin) เท่านั้น');
  }
  return session;
}

function isLoginRateLimited_(role) {
  var key = role === 'AUTH' ? 'AUTH_LOGIN_FAILS' : (role === 'STAFF' ? 'STAFF_LOGIN_FAILS' : 'ADMIN_LOGIN_FAILS');
  var count = parseInt(CacheService.getScriptCache().get(key) || '0', 10) || 0;
  return count >= 10;
}

function recordFailedLoginAttempt_(role) {
  var key = role === 'AUTH' ? 'AUTH_LOGIN_FAILS' : (role === 'STAFF' ? 'STAFF_LOGIN_FAILS' : 'ADMIN_LOGIN_FAILS');
  var cache = CacheService.getScriptCache();
  var count = parseInt(cache.get(key) || '0', 10) || 0;
  cache.put(key, String(count + 1), 300);
}

function clearFailedLoginAttempts_(role) {
  var key = role === 'AUTH' ? 'AUTH_LOGIN_FAILS' : (role === 'STAFF' ? 'STAFF_LOGIN_FAILS' : 'ADMIN_LOGIN_FAILS');
  CacheService.getScriptCache().remove(key);
}

function getOrBindSpreadsheet_(props) {
  var savedId = props.getProperty(PROP_KEYS_.SPREADSHEET_ID);
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (e) {
      Logger.log('ไม่สามารถเปิด Spreadsheet เดิมจาก Script Properties: ' + e.message);
    }
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error('กรุณาสร้างหรือเปิด Google Sheets ก่อน แล้วเปิด Extensions > Apps Script จากไฟล์นั้น');
  }
  props.setProperty(PROP_KEYS_.SPREADSHEET_ID, active.getId());
  return active;
}

function getSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty(PROP_KEYS_.SPREADSHEET_ID);
  if (savedId) {
    return SpreadsheetApp.openById(savedId);
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw createUserError_('ยังไม่ได้ตั้งค่าฐานข้อมูล กรุณาให้เจ้าของระบบเรียกใช้ฟังก์ชัน setupSystem ก่อน');
  }
  return active;
}

function ensureSheetWithHeaders_(ss, sheetName, headers) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  } else {
    var existingHeaders = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
    var isBlankRow = existingHeaders.every(function(cell) { return String(cell || '').trim() === ''; });
    if (isBlankRow) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
    }
  }
  return sheet;
}

function seedDefaultCategoriesIfNeeded_(catSheet) {
  var existingNames = {};
  var lastRow = catSheet.getLastRow();
  if (lastRow > 1) {
    var existing = catSheet.getRange(2, 2, lastRow - 1, 1).getValues();
    for (var i = 0; i < existing.length; i++) {
      var n = String(existing[i][0] || '').trim().toLowerCase();
      if (n) existingNames[n] = true;
    }
  }

  var nowIso = new Date().toISOString();
  var toInsert = [];
  for (var j = 0; j < DEFAULT_CATEGORIES_.length; j++) {
    var catName = DEFAULT_CATEGORIES_[j];
    if (!existingNames[catName.toLowerCase()]) {
      toInsert.push([Utilities.getUuid(), catName, true, nowIso, nowIso]);
    }
  }

  if (toInsert.length > 0) {
    catSheet.getRange(catSheet.getLastRow() + 1, 1, toInsert.length, CATEGORY_HEADERS_.length).setValues(toInsert);
  }
  return toInsert.length;
}

function seedDefaultSettingsIfNeeded_(setSheet) {
  var existingKeys = {};
  var lastRow = setSheet.getLastRow();
  if (lastRow > 1) {
    var rows = setSheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < rows.length; i++) {
      var k = String(rows[i][0] || '').trim();
      if (k) existingKeys[k] = true;
    }
  }

  var nowIso = new Date().toISOString();
  var defaults = [
    ['systemName', APP_CONFIG.SYSTEM_NAME, 'ชื่อระบบ', nowIso],
    ['schoolName', APP_CONFIG.SCHOOL_NAME, 'ชื่อโรงเรียน', nowIso],
    ['departmentName', APP_CONFIG.DEPARTMENT_NAME, 'ชื่อหน่วยงาน', nowIso],
    ['logoUrl', APP_CONFIG.DEFAULT_LOGO_URL, 'URL ตราสัญลักษณ์โรงเรียน', nowIso],
    ['maxFileSizeMb', String(APP_CONFIG.DEFAULT_MAX_FILE_SIZE_MB), 'ขนาดไฟล์อัปโหลดสูงสุด (MB)', nowIso],
    ['academicYears', JSON.stringify(getDefaultAcademicYears_()), 'รายการปีการศึกษา (JSON)', nowIso]
  ];

  var toAdd = [];
  for (var j = 0; j < defaults.length; j++) {
    if (!existingKeys[defaults[j][0]]) {
      toAdd.push(defaults[j]);
    }
  }
  if (toAdd.length > 0) {
    setSheet.getRange(setSheet.getLastRow() + 1, 1, toAdd.length, SETTING_HEADERS_.length).setValues(toAdd);
  }
}

function getDefaultAcademicYears_() {
  var currentBuddhistYear = new Date().getFullYear() + 543;
  var out = [];
  for (var y = currentBuddhistYear + 1; y >= currentBuddhistYear - 5; y--) {
    out.push({ year: String(y), isActive: true });
  }
  return out;
}

function isValidAcademicYear_(yearStr) {
  if (!/^\d{4}$/.test(String(yearStr || '').trim())) return false;
  var num = Number(yearStr);
  return num >= 2500 && num <= 2699;
}

function readAcademicYears_(ss) {
  var sheet = ss.getSheetByName(SHEET_NAMES_.SETTINGS);
  if (sheet && sheet.getLastRow() > 1) {
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim() === 'academicYears') {
        var rawVal = String(rows[i][1] || '').trim();
        if (rawVal) {
          try {
            var parsed = JSON.parse(rawVal);
            if (Array.isArray(parsed) && parsed.length > 0) {
              var cleaned = [];
              var seen = {};
              for (var j = 0; j < parsed.length; j++) {
                var item = parsed[j];
                var yr = typeof item === 'string' ? item.trim() : String((item && item.year) || '').trim();
                var active = typeof item === 'string' ? true : Boolean(item && item.isActive !== false);
                if (isValidAcademicYear_(yr) && !seen[yr]) {
                  seen[yr] = true;
                  cleaned.push({ year: yr, isActive: active });
                }
              }
              if (cleaned.length > 0) {
                cleaned.sort(function(a, b) { return Number(b.year) - Number(a.year); });
                return cleaned;
              }
            }
          } catch (e) {}
        }
      }
    }
  }
  return getDefaultAcademicYears_();
}

function writeAcademicYears_(ss, yearsList) {
  var sheet = ss.getSheetByName(SHEET_NAMES_.SETTINGS);
  if (!sheet) return;
  var nowIso = new Date().toISOString();
  var serialized = JSON.stringify(yearsList);
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var keys = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (String(keys[i][0] || '').trim() === 'academicYears') {
        sheet.getRange(i + 2, 2).setValue(serialized);
        sheet.getRange(i + 2, 4).setValue(nowIso);
        SpreadsheetApp.flush();
        return;
      }
    }
  }
  sheet.appendRow(['academicYears', serialized, 'รายการปีการศึกษา (JSON)', nowIso]);
  SpreadsheetApp.flush();
}

function buildPublicAcademicYearsList_(managedYears, publishedDocs) {
  var seen = {};
  var out = [];
  for (var i = 0; i < managedYears.length; i++) {
    if (managedYears[i].isActive && !seen[managedYears[i].year]) {
      seen[managedYears[i].year] = true;
      out.push(managedYears[i].year);
    }
  }
  for (var j = 0; j < publishedDocs.length; j++) {
    var docYear = String(publishedDocs[j].academicYear || '').trim();
    if (docYear && !seen[docYear]) {
      seen[docYear] = true;
      out.push(docYear);
    }
  }
  out.sort(function(a, b) { return Number(b) - Number(a); });
  return out;
}

function ensurePrivateDriveFolder_(props) {
  var savedFolderId = props.getProperty(PROP_KEYS_.DRIVE_FOLDER_ID);
  if (savedFolderId) {
    try {
      var existingFolder = DriveApp.getFolderById(savedFolderId);
      if (!existingFolder.isTrashed()) {
        return { id: existingFolder.getId(), name: existingFolder.getName(), created: false };
      }
    } catch (e) {
      Logger.log('ไม่พบโฟลเดอร์เดิมใน Drive จะสร้างใหม่: ' + e.message);
    }
  }

  var folder = DriveApp.createFolder(APP_CONFIG.DRIVE_FOLDER_NAME);
  folder.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  props.setProperty(PROP_KEYS_.DRIVE_FOLDER_ID, folder.getId());
  return { id: folder.getId(), name: folder.getName(), created: true };
}

function validateDatabaseStructure_(ss) {
  var required = [
    { name: SHEET_NAMES_.DOCUMENTS, headers: DOCUMENT_HEADERS_ },
    { name: SHEET_NAMES_.CATEGORIES, headers: CATEGORY_HEADERS_ },
    { name: SHEET_NAMES_.SETTINGS, headers: SETTING_HEADERS_ }
  ];
  for (var i = 0; i < required.length; i++) {
    var sh = ss.getSheetByName(required[i].name);
    if (!sh) {
      throw new Error('ไม่พบชีต ' + required[i].name);
    }
    var actual = sh.getRange(1, 1, 1, required[i].headers.length).getValues()[0];
    for (var j = 0; j < required[i].headers.length; j++) {
      if (String(actual[j]).trim() !== required[i].headers[j]) {
        throw new Error(
          'หัวตารางของชีต ' + required[i].name + ' คอลัมน์ที่ ' + (j + 1) +
          ' ไม่ตรงตามมาตรฐาน (ต้องการ ' + required[i].headers[j] + ')'
        );
      }
    }
  }
}

function readPublicSettings_(ss) {
  var settings = {
    systemName: APP_CONFIG.SYSTEM_NAME,
    schoolName: APP_CONFIG.SCHOOL_NAME,
    departmentName: APP_CONFIG.DEPARTMENT_NAME,
    logoUrl: APP_CONFIG.DEFAULT_LOGO_URL,
    maxFileSizeMb: APP_CONFIG.DEFAULT_MAX_FILE_SIZE_MB
  };

  var sheet = ss.getSheetByName(SHEET_NAMES_.SETTINGS);
  if (!sheet || sheet.getLastRow() <= 1) return settings;

  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  for (var i = 0; i < rows.length; i++) {
    var key = String(rows[i][0] || '').trim();
    var val = String(rows[i][1] || '').trim();
    if (key === 'systemName' && val) settings.systemName = val;
    if (key === 'schoolName' && val) settings.schoolName = val;
    if (key === 'departmentName' && val) settings.departmentName = val;
    if (key === 'logoUrl') settings.logoUrl = isSafeHttpsUrl_(val) ? val : '';
    if (key === 'maxFileSizeMb') {
      var num = Number(val);
      if (!isNaN(num) && num >= 1 && num <= 25) {
        settings.maxFileSizeMb = num;
      }
    }
  }
  return settings;
}

function readAllCategories_(ss) {
  var sheet = ss.getSheetByName(SHEET_NAMES_.CATEGORIES);
  if (!sheet || sheet.getLastRow() <= 1) return [];

  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, CATEGORY_HEADERS_.length).getValues();
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var id = String(rows[i][0] || '').trim();
    var name = stripSanitizedPrefix_(rows[i][1]);
    if (!id || !name) continue;
    out.push({
      id: id,
      name: name,
      isActive: toBool_(rows[i][2]),
      createdAt: normalizeIsoDate_(rows[i][3]),
      updatedAt: normalizeIsoDate_(rows[i][4])
    });
  }
  return out;
}

function readAllDocuments_(ss) {
  var sheet = ss.getSheetByName(SHEET_NAMES_.DOCUMENTS);
  if (!sheet || sheet.getLastRow() <= 1) return [];

  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DOCUMENT_HEADERS_.length).getValues();
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    if (!String(rows[i][0] || '').trim()) continue;
    out.push(mapRowToDocument_(rows[i]));
  }
  return out;
}

function mapRowToDocument_(row) {
  return {
    id: String(row[0] || '').trim(),
    title: stripSanitizedPrefix_(row[1]),
    categoryId: String(row[2] || '').trim(),
    description: stripSanitizedPrefix_(row[3]),
    academicYear: stripSanitizedPrefix_(row[4]),
    attachmentType: String(row[5] || 'URL').trim().toUpperCase(),
    fileId: String(row[6] || '').trim(),
    fileName: stripSanitizedPrefix_(row[7]),
    fileUrl: stripSanitizedPrefix_(row[8]),
    mimeType: String(row[9] || '').trim(),
    fileSize: Number(row[10]) || 0,
    publisher: stripSanitizedPrefix_(row[11]).trim(),
    status: String(row[12] || 'DRAFT').trim().toUpperCase(),
    downloadCount: Math.max(0, parseInt(row[13], 10) || 0),
    createdAt: normalizeIsoDate_(row[14]),
    updatedAt: normalizeIsoDate_(row[15]),
    publishedAt: normalizeIsoDate_(row[16]),
    isDeleted: toBool_(row[17]),
    deletedAt: normalizeIsoDate_(row[18])
  };
}

function formatPublicDocument_(doc, categoryMap) {
  var links = buildDocumentLinkMeta_(doc);
  return {
    id: doc.id,
    title: doc.title,
    categoryId: doc.categoryId,
    categoryName: categoryMap[doc.categoryId] || 'เอกสารอื่น ๆ',
    description: doc.description,
    academicYear: doc.academicYear,
    attachmentType: doc.attachmentType,
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    viewUrl: links.viewUrl,
    downloadUrl: links.downloadUrl,
    canDirectDownload: links.canDirectDownload,
    publisher: doc.publisher || 'กลุ่มบริหารงานวิชาการ',
    downloadCount: doc.downloadCount,
    publishedAt: doc.publishedAt || doc.createdAt
  };
}

function formatAdminDocument_(doc, categoryMap) {
  var links = buildDocumentLinkMeta_(doc);
  return {
    id: doc.id,
    title: doc.title,
    categoryId: doc.categoryId,
    categoryName: categoryMap[doc.categoryId] || 'เอกสารอื่น ๆ',
    description: doc.description,
    academicYear: doc.academicYear,
    attachmentType: doc.attachmentType,
    fileId: doc.fileId,
    fileName: doc.fileName,
    fileUrl: doc.fileUrl,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    viewUrl: links.viewUrl,
    downloadUrl: links.downloadUrl,
    canDirectDownload: links.canDirectDownload,
    publisher: doc.publisher,
    status: doc.status,
    downloadCount: doc.downloadCount,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    publishedAt: doc.publishedAt,
    isDeleted: doc.isDeleted,
    deletedAt: doc.deletedAt
  };
}

function buildDocumentLinkMeta_(doc) {
  if (doc.attachmentType === 'FILE' && doc.fileId) {
    return {
      viewUrl: 'https://drive.google.com/file/d/' + encodeURIComponent(doc.fileId) + '/view',
      downloadUrl: 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(doc.fileId),
      canDirectDownload: true
    };
  }

  var safeUrl = isSafeHttpsUrl_(doc.fileUrl) ? doc.fileUrl : '';
  var driveId = extractGoogleDriveFileId_(safeUrl);
  if (driveId && safeUrl.indexOf('drive.google.com') !== -1) {
    return {
      viewUrl: safeUrl,
      downloadUrl: 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(driveId),
      canDirectDownload: true
    };
  }

  return {
    viewUrl: safeUrl,
    downloadUrl: safeUrl,
    canDirectDownload: false
  };
}

function uploadFileToDrive_(fileData, maxFileSizeMb) {
  var rawName = cleanText_(fileData.fileName, 180);
  var mimeType = cleanText_(fileData.mimeType, 120).toLowerCase();
  var base64 = String(fileData.base64Data || '');

  if (!rawName || !base64) {
    throw createUserError_('ข้อมูลไฟล์อัปโหลดไม่ครบถ้วน');
  }

  var extMatch = rawName.toLowerCase().match(/\.([a-z0-9]+)$/);
  var ext = extMatch ? extMatch[1] : '';
  if (!ext || !ALLOWED_FILE_EXTENSIONS_[ext]) {
    throw createUserError_('ไม่รองรับประเภทไฟล์นี้ (รองรับเฉพาะ PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, ZIP, JPG, PNG)');
  }

  var allowedMimes = ALLOWED_FILE_EXTENSIONS_[ext];
  var resolvedMime = allowedMimes[0];
  if (mimeType && allowedMimes.indexOf(mimeType) !== -1) {
    resolvedMime = mimeType;
  }

  var bytes = Utilities.base64Decode(base64);
  var maxBytes = Math.floor((Number(maxFileSizeMb) || APP_CONFIG.DEFAULT_MAX_FILE_SIZE_MB) * 1024 * 1024);
  if (bytes.length === 0) {
    throw createUserError_('ไฟล์เอกสารมีขนาด 0 ไบต์ ไม่สามารถอัปโหลดได้');
  }
  if (bytes.length > maxBytes) {
    throw createUserError_('ขนาดไฟล์เกินกำหนดสูงสุด (' + maxFileSizeMb + ' MB)');
  }

  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty(PROP_KEYS_.DRIVE_FOLDER_ID);
  if (!folderId) {
    throw createUserError_('ยังไม่ได้ตั้งค่าโฟลเดอร์จัดเก็บไฟล์ กรุณาให้เจ้าของระบบเรียกใช้ฟังก์ชัน setupSystem');
  }

  var folder = DriveApp.getFolderById(folderId);
  var safeName = rawName.replace(/[\\/:*?"<>|]/g, '_');
  var blob = Utilities.newBlob(bytes, resolvedMime, safeName);
  var file = folder.createFile(blob);

  file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);

  return {
    fileId: file.getId(),
    fileName: file.getName(),
    fileUrl: 'https://drive.google.com/file/d/' + encodeURIComponent(file.getId()) + '/view',
    mimeType: resolvedMime,
    fileSize: bytes.length
  };
}

function applyDriveSharingPolicy_(fileId, status) {
  var file;
  try {
    file = DriveApp.getFileById(fileId);
    if (file.isTrashed()) {
      throw createUserError_('ไฟล์เอกสารใน Google Drive ถูกลบไปแล้ว ไม่สามารถเปลี่ยนสิทธิ์ได้');
    }
  } catch (e) {
    throw createUserError_('ไม่พบไฟล์เอกสารใน Google Drive หรือระบบไม่มีสิทธิ์เข้าถึงไฟล์นี้');
  }

  if (status === 'PUBLISHED') {
    var mode = String(APP_CONFIG.DRIVE_PUBLISH_ACCESS || 'AUTO').trim().toUpperCase();
    if (mode === 'ANYONE') {
      try {
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        return;
      } catch (anyoneErr) {
        Logger.log('ANYONE_WITH_LINK sharing failed: ' + anyoneErr.message);
        throw createUserError_('ไม่สามารถเปิดสิทธิ์การเข้าถึงไฟล์ใน Google Drive ได้ กรุณาตรวจสอบนโยบายการแชร์ของบัญชีผู้ติดตั้ง');
      }
    }

    try {
      file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      Logger.log('DOMAIN_WITH_LINK sharing failed: ' + shareErr.message);
      if (mode === 'AUTO') {
        try {
          file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          Logger.log('Fallback to ANYONE_WITH_LINK succeeded for file ' + fileId);
          return;
        } catch (fallbackErr) {
          Logger.log('Fallback ANYONE_WITH_LINK sharing failed: ' + fallbackErr.message);
        }
      }
      throw createUserError_(
        'ไม่สามารถกำหนดสิทธิ์อ่านไฟล์ใน Google Drive ได้ ระบบยังคงสถานะเดิมไว้เพื่อความปลอดภัย (กรุณาตรวจสอบนโยบายการแชร์ไฟล์ของบัญชีผู้ติดตั้ง หรือปรับค่า DRIVE_PUBLISH_ACCESS ใน APP_CONFIG)'
      );
    }
  } else {
    revokeDriveSharing_(fileId);
  }
}

function revokeDriveSharing_(fileId) {
  try {
    var file = DriveApp.getFileById(fileId);
    file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  } catch (e) {
    Logger.log('revokeDriveSharing_ warning for ' + fileId + ': ' + e.message);
  }
}

function safelyRevokeAndTrashOldFile_(fileId) {
  try {
    var file = DriveApp.getFileById(fileId);
    file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    file.setTrashed(true);
  } catch (e) {
    Logger.log('safelyRevokeAndTrashOldFile_ warning for ' + fileId + ': ' + e.message);
  }
}

function checkDriveFileAccessible_(fileId) {
  try {
    var file = DriveApp.getFileById(fileId);
    if (file.isTrashed()) {
      return { accessible: false, message: 'ไฟล์เอกสารถูกลบออกจาก Google Drive แล้ว กรุณาแจ้งผู้ดูแลระบบ' };
    }
    var access = file.getSharingAccess();
    if (access === DriveApp.Access.PRIVATE) {
      return {
        accessible: false,
        message: 'ไฟล์นี้ยังไม่ได้เปิดสิทธิ์การเข้าถึงสำหรับบุคลากร กรุณาแจ้งผู้ดูแลระบบตรวจสอบสถานะการเผยแพร่'
      };
    }
    return { accessible: true, message: '' };
  } catch (e) {
    return {
      accessible: false,
      message: 'ไม่สามารถเข้าถึงไฟล์เอกสารได้ หรือไฟล์อาจถูกลบ/ไม่มีสิทธิ์เปิดไฟล์'
    };
  }
}

function findRowById_(sheet, id) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1 || !id) return null;
  var numCols = sheet.getLastColumn();
  var values = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === id) {
      return { rowNumber: i + 2, values: values[i] };
    }
  }
  return null;
}

function buildCategoryMap_(categories) {
  var map = {};
  for (var i = 0; i < categories.length; i++) {
    map[categories[i].id] = categories[i].name;
  }
  return map;
}

function categoryExists_(categories, categoryId) {
  for (var i = 0; i < categories.length; i++) {
    if (categories[i].id === categoryId) return true;
  }
  return false;
}

function sortByLatestPublished_(a, b) {
  var ta = Date.parse(a.publishedAt || '') || 0;
  var tb = Date.parse(b.publishedAt || '') || 0;
  return tb - ta;
}

function sortByLatestUpdated_(a, b) {
  var ta = Date.parse(a.updatedAt || a.createdAt || '') || 0;
  var tb = Date.parse(b.updatedAt || b.createdAt || '') || 0;
  return tb - ta;
}

function isDuplicateRequest_(requestId) {
  try {
    return Boolean(CacheService.getScriptCache().get('REQ_' + requestId));
  } catch (e) {
    return false;
  }
}

function markRequestProcessed_(requestId) {
  try {
    CacheService.getScriptCache().put('REQ_' + requestId, '1', 600);
  } catch (e) {}
}

function isSafeHttpsUrl_(url) {
  if (!url || typeof url !== 'string') return false;
  var trimmed = url.trim();
  if (!/^https:\/\/[a-z0-9.-]+(\.[a-z]{2,}|:[0-9]+)(\/[^\s]*)?$/i.test(trimmed)) {
    return false;
  }
  var lower = trimmed.toLowerCase();
  if (
    lower.indexOf('javascript:') !== -1 ||
    lower.indexOf('data:') !== -1 ||
    lower.indexOf('://localhost') !== -1 ||
    lower.indexOf('://127.') !== -1 ||
    lower.indexOf('://0.') !== -1 ||
    lower.indexOf('://[::1]') !== -1 ||
    lower.indexOf('://169.254.') !== -1 ||
    lower.indexOf('://10.') !== -1 ||
    lower.indexOf('://192.168.') !== -1 ||
    /^https:\/\/172\.(1[6-9]|2\d|3[0-1])\./.test(lower)
  ) {
    return false;
  }
  return true;
}

function extractGoogleDriveFileId_(url) {
  if (!url) return '';
  var m1 = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (m1) return m1[1];
  var m2 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m2) return m2[1];
  return '';
}

function parseExternalUrlMeta_(url) {
  var driveId = extractGoogleDriveFileId_(url);
  var lower = url.toLowerCase();
  if (lower.indexOf('docs.google.com/document') !== -1) {
    return { driveFileId: driveId, displayName: 'Google Docs', mimeType: 'application/vnd.google-apps.document' };
  }
  if (lower.indexOf('docs.google.com/spreadsheets') !== -1) {
    return { driveFileId: driveId, displayName: 'Google Sheets', mimeType: 'application/vnd.google-apps.spreadsheet' };
  }
  if (lower.indexOf('docs.google.com/presentation') !== -1) {
    return { driveFileId: driveId, displayName: 'Google Slides', mimeType: 'application/vnd.google-apps.presentation' };
  }
  if (lower.indexOf('drive.google.com') !== -1) {
    return { driveFileId: driveId, displayName: 'Google Drive File', mimeType: 'application/vnd.google-apps.file' };
  }
  return { driveFileId: '', displayName: 'ลิงก์เอกสารภายนอก (HTTPS)', mimeType: 'text/uri-list' };
}

function sanitizeSheetCell_(val) {
  var str = String(val === null || val === undefined ? '' : val);
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function stripSanitizedPrefix_(val) {
  var str = String(val === null || val === undefined ? '' : val);
  if (/^'[=+\-@\t\r]/.test(str)) {
    return str.substring(1);
  }
  return str;
}

function escapeCsvCell_(val) {
  var str = String(val === null || val === undefined ? '' : val);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  if (/[",\r\n]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function cleanText_(val, maxLen) {
  var str = String(val === null || val === undefined ? '' : val).trim();
  if (maxLen && str.length > maxLen) {
    str = str.substring(0, maxLen);
  }
  return str;
}

function toBool_(val) {
  if (typeof val === 'boolean') return val;
  var s = String(val || '').trim().toUpperCase();
  return s === 'TRUE' || s === '1' || s === 'YES';
}

function normalizeIsoDate_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return val.toISOString();
  }
  var parsed = Date.parse(String(val));
  return isNaN(parsed) ? '' : new Date(parsed).toISOString();
}

function createUserError_(msg) {
  var err = new Error(msg);
  err.isUserSafe = true;
  return err;
}

function createUnauthorizedError_(msg) {
  var err = new Error(msg);
  err.isUserSafe = true;
  err.isUnauthorized = true;
  return err;
}

function createForbiddenError_(msg) {
  var err = new Error(msg);
  err.isUserSafe = true;
  err.isForbidden = true;
  return err;
}

function handleAdminError_(fnName, err) {
  Logger.log(fnName + ' error: ' + (err && err.stack ? err.stack : err));
  return {
    success: false,
    unauthorized: Boolean(err && err.isUnauthorized),
    forbidden: Boolean(err && err.isForbidden),
    error: err && err.isUserSafe
      ? err.message
      : 'เกิดข้อผิดพลาดในการดำเนินการ กรุณาลองใหม่อีกครั้ง หรือติดต่อผู้ดูแลระบบ'
  };
}
