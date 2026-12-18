import crypto from 'node:crypto';

export interface CategoryRecord {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicYearRecord {
  year: string;
  isActive: boolean;
}

export interface DocumentRecord {
  id: string;
  title: string;
  categoryId: string;
  description: string;
  academicYear: string;
  attachmentType: 'FILE' | 'URL';
  fileId: string;
  fileName: string;
  fileUrl: string;
  mimeType: string;
  fileSize: number;
  publisher: string;
  status: 'DRAFT' | 'PUBLISHED';
  downloadCount: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
  isDeleted: boolean;
  deletedAt: string;
}

export interface PublicSettings {
  systemName: string;
  schoolName: string;
  departmentName: string;
  logoUrl: string;
  maxFileSizeMb: number;
}

export type UserRole = 'ADMIN' | 'STAFF';

export interface StaffUserRecord {
  id: string;
  username: string;
  displayName: string;
  passwordSaltHex: string;
  passwordHashHex: string;
  isActive: boolean;
  tokenVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicStaffUser {
  id: string;
  username: string;
  displayName: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaveStaffUserInput {
  id?: string;
  username: string;
  displayName: string;
  password?: string;
}

export interface AdminSessionRecord {
  role: UserRole;
  displayName: string;
  staffId?: string;
  username?: string;
  expiresAt: number;
  version: number;
}

class UnauthorizedAdminError extends Error {
  public readonly isUnauthorized = true;
  constructor(message: string) {
    super(message);
    this.name = 'UnauthorizedAdminError';
  }
}

class ForbiddenRoleError extends Error {
  public readonly isForbidden = true;
  constructor(message: string) {
    super(message);
    this.name = 'ForbiddenRoleError';
  }
}

export interface SaveDocumentInput {
  id?: string;
  requestId?: string;
  title: string;
  categoryId: string;
  description?: string;
  academicYear?: string;
  recordedBy?: string;
  status: 'DRAFT' | 'PUBLISHED';
  attachmentType?: 'FILE' | 'URL' | '';
  fileData?: {
    fileName: string;
    mimeType: string;
    base64Data: string;
  } | null;
  externalUrl?: string;
}

export const DEFAULT_CATEGORIES: string[] = [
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
  'งานจัดการเรียนการสอน',
];

export const ALLOWED_EXTENSIONS: Record<string, string[]> = {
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
  png: ['image/png'],
};

const THAI_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

export function sanitizeFormulaCell(value: unknown): string {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function escapeCsvCell(value: unknown): string {
  const safe = sanitizeFormulaCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export interface BulkImportRowInput {
  rowNumber?: number;
  title?: string;
  categoryNameOrId?: string;
  categoryId?: string;
  categoryName?: string;
  externalUrl?: string;
  fileUrl?: string;
  academicYear?: string;
  description?: string;
  status?: string;
  recordedBy?: string;
  publisher?: string;
}

export const BULK_IMPORT_TEMPLATE_HEADERS = [
  'ชื่อเอกสาร',
  'หมวดหมู่',
  'ลิงก์เอกสาร (HTTPS)',
  'ปีการศึกษา',
  'รายละเอียด',
  'สถานะ',
  'ผู้บันทึก',
] as const;

export function buildBulkImportTemplateCsv(
  categories: Array<{ name: string; isActive?: boolean }>,
  defaultYear?: string,
): string {
  const activeNames = categories.filter((c) => c.isActive !== false).map((c) => c.name);
  const cat1 = activeNames[0] || 'หลักสูตรสถานศึกษา';
  const cat2 = activeNames[1] || 'งานรับนักเรียน';
  const yr = defaultYear && isValidAcademicYear(defaultYear) ? defaultYear : String(new Date().getFullYear() + 543);
  const rows = [
    [...BULK_IMPORT_TEMPLATE_HEADERS],
    [
      'ตัวอย่าง: หลักสูตรสถานศึกษา ปีการศึกษา ' + yr,
      cat1,
      'https://drive.google.com/file/d/1EXAMPLE_FILE_ID_01/view',
      yr,
      'เอกสารตัวอย่าง (ลบแถวนี้ก่อนนำเข้าจริง)',
      'ฉบับร่าง',
      '',
    ],
    [
      'ตัวอย่าง: ประกาศรับสมัครนักเรียน ปีการศึกษา ' + yr,
      cat2,
      'https://drive.google.com/file/d/1EXAMPLE_FILE_ID_02/view',
      yr,
      'สามารถระบุสถานะเป็น ฉบับร่าง หรือ เผยแพร่',
      'เผยแพร่',
      '',
    ],
  ];
  return '\uFEFF' + rows.map((r) => r.map((cell) => escapeCsvCell(cell)).join(',')).join('\r\n');
}

export function parseCsvRows(rawText: string): string[][] {
  const text = String(rawText || '').replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => String(cell || '').trim() !== ''));
}

export function isSafeHttpsUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!/^https:\/\/[a-z0-9.-]+(\.[a-z]{2,}|:[0-9]+)(\/[^\s]*)?$/i.test(trimmed)) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('javascript:') ||
    lower.includes('data:') ||
    lower.includes('://localhost') ||
    lower.includes('://127.') ||
    lower.includes('://0.') ||
    lower.includes('://[::1]') ||
    lower.includes('://169.254.') ||
    lower.includes('://10.') ||
    lower.includes('://192.168.') ||
    /^https:\/\/172\.(1[6-9]|2\d|3[0-1])\./.test(lower)
  ) {
    return false;
  }
  return true;
}

export function extractGoogleDriveFileId(url: string): string {
  const s = String(url || '');
  let m = s.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (m && m[1]) return m[1];
  m = s.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
  if (m && m[1]) return m[1];
  m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (m && m[1]) return m[1];
  m = s.match(/\/presentation\/d\/([a-zA-Z0-9_-]+)/);
  if (m && m[1]) return m[1];
  m = s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m && m[1]) return m[1];
  return '';
}

export function validateUploadFileMeta(
  fileName: string,
  byteSize: number,
  maxFileSizeMb = 10,
): { valid: boolean; error?: string; resolvedMime?: string } {
  const cleanName = String(fileName || '').trim();
  const extMatch = cleanName.toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch ? extMatch[1] : '';
  if (!ext || !ALLOWED_EXTENSIONS[ext]) {
    return {
      valid: false,
      error: 'ไม่รองรับประเภทไฟล์นี้ (รองรับเฉพาะ PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, ZIP, JPG, PNG)',
    };
  }
  if (byteSize <= 0) {
    return { valid: false, error: 'ไฟล์เอกสารมีขนาด 0 ไบต์ ไม่สามารถอัปโหลดได้' };
  }
  const maxBytes = Math.floor(maxFileSizeMb * 1024 * 1024);
  if (byteSize > maxBytes) {
    return { valid: false, error: `ขนาดไฟล์เกินกำหนดสูงสุด (${maxFileSizeMb} MB)` };
  }
  return { valid: true, resolvedMime: ALLOWED_EXTENSIONS[ext][0] };
}

export interface PaginatedSlice<T> {
  items: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  startIndex: number;
  endIndex: number;
  hasPrev: boolean;
  hasNext: boolean;
}

export const DEFAULT_PAGE_SIZE = 10;

export function paginateItems<T>(
  allItems: readonly T[],
  requestedPage: number,
  pageSize: number = DEFAULT_PAGE_SIZE,
): PaginatedSlice<T> {
  const safePageSize = Math.max(1, Math.min(DEFAULT_PAGE_SIZE, Math.floor(pageSize) || DEFAULT_PAGE_SIZE));
  const totalItems = allItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const rawPage = Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1;
  const currentPage = Math.max(1, Math.min(totalPages, rawPage));
  const startIdx = (currentPage - 1) * safePageSize;
  const items = allItems.slice(startIdx, startIdx + safePageSize);
  return {
    items,
    currentPage,
    totalPages,
    totalItems,
    pageSize: safePageSize,
    startIndex: totalItems === 0 ? 0 : startIdx + 1,
    endIndex: totalItems === 0 ? 0 : Math.min(startIdx + safePageSize, totalItems),
    hasPrev: currentPage > 1,
    hasNext: currentPage < totalPages,
  };
}

export function formatThaiBuddhistDate(isoStr: string): string {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getDate()} ${THAI_MONTHS_SHORT[d.getMonth()]} ${d.getFullYear() + 543}`;
}

export function isValidAcademicYear(year: string): boolean {
  const clean = String(year || '').trim();
  if (!/^\d{4}$/.test(clean)) return false;
  const num = Number(clean);
  return num >= 2500 && num <= 2699;
}

export function getDefaultAcademicYears(): AcademicYearRecord[] {
  const currentBuddhistYear = new Date().getFullYear() + 543;
  const out: AcademicYearRecord[] = [];
  for (let y = currentBuddhistYear + 1; y >= currentBuddhistYear - 5; y--) {
    out.push({ year: String(y), isActive: true });
  }
  return out;
}

export function isValidStaffUsername(username: string): boolean {
  const clean = String(username || '').trim();
  if (clean.length < 3 || clean.length > 40) return false;
  if (/[\s<>"'&]/.test(clean)) return false;
  return true;
}

export function hashPasscodeScrypt(passcode: string, saltHex: string): Buffer {
  return crypto.scryptSync(String(passcode || ''), saltHex, 32);
}

export function verifyPasscodeScrypt(passcode: string, saltHex: string, expectedHashHex: string): boolean {
  if (!passcode || !saltHex || !expectedHashHex) return false;
  const computed = hashPasscodeScrypt(passcode, saltHex);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function buildDocumentLinkMeta(doc: Pick<DocumentRecord, 'attachmentType' | 'fileId' | 'fileUrl'>) {
  if (doc.attachmentType === 'FILE' && doc.fileId) {
    return {
      viewUrl: `https://drive.google.com/file/d/${encodeURIComponent(doc.fileId)}/view`,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${encodeURIComponent(doc.fileId)}`,
      canDirectDownload: true,
    };
  }
  const safeUrl = isSafeHttpsUrl(doc.fileUrl) ? doc.fileUrl : '';
  const m1 = safeUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  const m2 = safeUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  const driveId = m1 ? m1[1] : m2 ? m2[1] : '';

  if (driveId && safeUrl.includes('drive.google.com')) {
    return {
      viewUrl: safeUrl,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveId)}`,
      canDirectDownload: true,
    };
  }
  return {
    viewUrl: safeUrl,
    downloadUrl: safeUrl,
    canDirectDownload: false,
  };
}

const ADMIN_SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_LOGIN_FAILURES = 10;
const LOGIN_RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export class AcademicDocumentBackendEngine {
  public settings: PublicSettings;
  public categories: CategoryRecord[];
  public academicYears: AcademicYearRecord[];
  public documents: DocumentRecord[];
  private processedRequestIds: Set<string>;
  private idCounter = 100;
  private adminUsername: string;
  private passcodeSaltHex: string;
  private passcodeHashHex: string;
  private tokenVersion = 1;
  private staffUsers: StaffUserRecord[];
  private activeSessions: Map<string, AdminSessionRecord>;
  private loginFailures: Map<string, { count: number; windowResetAt: number }>;

  constructor(options?: {
    initialAdminUsername?: string;
    initialPasscode?: string;
    initialStaffUsername?: string;
    initialStaffDisplayName?: string;
    initialStaffPasscode?: string;
    seedPreviewData?: boolean;
  }) {
    this.adminUsername = String(options?.initialAdminUsername || '').trim() || 'admin2';
    const initialPass = String(options?.initialPasscode || '').trim() || '212224236';
    this.passcodeSaltHex = crypto.randomBytes(16).toString('hex');
    this.passcodeHashHex = hashPasscodeScrypt(initialPass, this.passcodeSaltHex).toString('hex');

    const baseTime = '2026-05-10T08:00:00.000Z';
    const initialStaffUser = String(options?.initialStaffUsername || '').trim() || 'staff1';
    const initialStaffDisplay = String(options?.initialStaffDisplayName || '').trim() || 'เจ้าหน้าที่กรอกข้อมูล 1';
    const initialStaffPass = String(options?.initialStaffPasscode || '').trim() || '223344';
    const staffSalt = crypto.randomBytes(16).toString('hex');
    const staffHash = hashPasscodeScrypt(initialStaffPass, staffSalt).toString('hex');
    this.staffUsers = [
      {
        id: 'staff-001',
        username: initialStaffUser,
        displayName: initialStaffDisplay,
        passwordSaltHex: staffSalt,
        passwordHashHex: staffHash,
        isActive: true,
        tokenVersion: 1,
        createdAt: baseTime,
        updatedAt: baseTime,
      },
    ];

    this.activeSessions = new Map<string, AdminSessionRecord>();
    this.loginFailures = new Map<string, { count: number; windowResetAt: number }>();
    this.processedRequestIds = new Set<string>();

    this.settings = {
      systemName: 'ระบบดาวน์โหลดเอกสารวิชาการ',
      schoolName: 'โรงเรียนราชประชานุเคราะห์ 51 จังหวัดบุรีรัมย์',
      departmentName: 'กลุ่มบริหารงานวิชาการ',
      logoUrl: '',
      maxFileSizeMb: 10,
    };

    this.categories = DEFAULT_CATEGORIES.map((name, idx) => ({
      id: `cat-${String(idx + 1).padStart(2, '0')}`,
      name,
      isActive: true,
      createdAt: baseTime,
      updatedAt: baseTime,
    }));

    this.academicYears = getDefaultAcademicYears();
    this.documents = options?.seedPreviewData === false ? [] : this.createSeedDocuments();
  }

  private nextId(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}-${Date.now()}-${this.idCounter}`;
  }

  private createSeedDocuments(): DocumentRecord[] {
    return [
      {
        id: 'doc-001',
        title: 'หลักสูตรสถานศึกษา โรงเรียนราชประชานุเคราะห์ 51 จังหวัดบุรีรัมย์ (ฉบับปรับปรุง พ.ศ. 2569)',
        categoryId: 'cat-01',
        description: 'เอกสารหลักสูตรสถานศึกษาฉบับสมบูรณ์สำหรับครูผู้สอนทุกกลุ่มสาระการเรียนรู้ ระดับประถมศึกษาและมัธยมศึกษา',
        academicYear: '2569',
        attachmentType: 'FILE',
        fileId: '1A2B3C4D5E6F_curriculum_2569',
        fileName: 'หลักสูตรสถานศึกษา_รปค51_2569.pdf',
        fileUrl: 'https://drive.google.com/file/d/1A2B3C4D5E6F_curriculum_2569/view',
        mimeType: 'application/pdf',
        fileSize: 4380120,
        publisher: 'ครูสมชาย ใจดี (งานหลักสูตร)',
        status: 'PUBLISHED',
        downloadCount: 148,
        createdAt: '2026-05-12T03:00:00.000Z',
        updatedAt: '2026-05-12T03:00:00.000Z',
        publishedAt: '2026-05-12T03:15:00.000Z',
        isDeleted: false,
        deletedAt: '',
      },
      {
        id: 'doc-002',
        title: 'ปฏิทินปฏิบัติงานวิชาการ ภาคเรียนที่ 1 ปีการศึกษา 2569',
        categoryId: 'cat-07',
        description: 'กำหนดการส่งแผนการจัดการเรียนรู้ การสอบกลางภาค การสอบปลายภาค และการส่งผลการเรียน ปพ.5',
        academicYear: '2569',
        attachmentType: 'FILE',
        fileId: '1A2B3C4D5E6F_calendar_2569',
        fileName: 'ปฏิทินวิชาการ_ภาคเรียนที่1_2569.pdf',
        fileUrl: 'https://drive.google.com/file/d/1A2B3C4D5E6F_calendar_2569/view',
        mimeType: 'application/pdf',
        fileSize: 1245000,
        publisher: 'นางสาวกานดา ศรีสุข (เจ้าหน้าที่วิชาการ)',
        status: 'PUBLISHED',
        downloadCount: 215,
        createdAt: '2026-05-14T04:00:00.000Z',
        updatedAt: '2026-05-14T04:00:00.000Z',
        publishedAt: '2026-05-14T04:10:00.000Z',
        isDeleted: false,
        deletedAt: '',
      },
      {
        id: 'doc-003',
        title: 'แบบฟอร์มแผนการจัดการเรียนรู้ Active Learning (ไฟล์ Word แก้ไขได้)',
        categoryId: 'cat-02',
        description: 'แบบฟอร์มมาตรฐานสำหรับจัดทำแผนการจัดการเรียนรู้รายหน่วย ประจำปีการศึกษา 2569',
        academicYear: '2569',
        attachmentType: 'FILE',
        fileId: '1A2B3C4D5E6F_lesson_plan_2569',
        fileName: 'แบบฟอร์มแผนการจัดการเรียนรู้_2569.docx',
        fileUrl: 'https://drive.google.com/file/d/1A2B3C4D5E6F_lesson_plan_2569/view',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: 386400,
        publisher: 'ครูวิภาดา รักเรียน (งานพัฒนาการสอน)',
        status: 'PUBLISHED',
        downloadCount: 184,
        createdAt: '2026-05-18T02:30:00.000Z',
        updatedAt: '2026-05-18T02:30:00.000Z',
        publishedAt: '2026-05-18T02:45:00.000Z',
        isDeleted: false,
        deletedAt: '',
      },
      {
        id: 'doc-004',
        title: 'แบบบันทึกผลการพัฒนาคุณภาพผู้เรียน (ปพ.5 ออนไลน์)',
        categoryId: 'cat-03',
        description: 'ไฟล์ตารางคำนวณคะแนนเก็บและประเมินผลการเรียนตามเกณฑ์กลุ่มบริหารงานวิชาการ',
        academicYear: '2569',
        attachmentType: 'FILE',
        fileId: '1A2B3C4D5E6F_pp5_template',
        fileName: 'แบบบันทึก_ปพ5_2569.xlsx',
        fileUrl: 'https://drive.google.com/file/d/1A2B3C4D5E6F_pp5_template/view',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        fileSize: 612000,
        publisher: 'ครูประเสริฐ มั่นคง (งานวัดและประเมินผล)',
        status: 'PUBLISHED',
        downloadCount: 96,
        createdAt: '2026-05-20T06:00:00.000Z',
        updatedAt: '2026-05-20T06:00:00.000Z',
        publishedAt: '2026-05-20T06:30:00.000Z',
        isDeleted: false,
        deletedAt: '',
      },
      {
        id: 'doc-005',
        title: 'แบบฟอร์มขออนุมัติแก้ไขผลการเรียน 0, ร, มส และขอส่งผลการเรียนล่าช้า',
        categoryId: 'cat-04',
        description: 'แบบคำร้องงานทะเบียนวัดผลสำหรับครูประจำวิชาและครูที่ปรึกษา',
        academicYear: '2569',
        attachmentType: 'FILE',
        fileId: '1A2B3C4D5E6F_reg_form',
        fileName: 'คำร้องแก้ไขผลการเรียน_งานทะเบียน.pdf',
        fileUrl: 'https://drive.google.com/file/d/1A2B3C4D5E6F_reg_form/view',
        mimeType: 'application/pdf',
        fileSize: 285000,
        publisher: 'ครูสุนีย์ พูนสุข (งานทะเบียนนักเรียน)',
        status: 'PUBLISHED',
        downloadCount: 73,
        createdAt: '2026-06-01T02:00:00.000Z',
        updatedAt: '2026-06-01T02:00:00.000Z',
        publishedAt: '2026-06-01T02:10:00.000Z',
        isDeleted: false,
        deletedAt: '',
      },
      {
        id: 'doc-006',
        title: 'แบบนิเทศติดตามการจัดการเรียนรู้ในชั้นเรียน (Google Docs)',
        categoryId: 'cat-05',
        description: 'แบบบันทึกการนิเทศการสอนสำหรับหัวหน้ากลุ่มสาระและคณะกรรมการนิเทศภายใน',
        academicYear: '2569',
        attachmentType: 'URL',
        fileId: '',
        fileName: 'Google Docs',
        fileUrl: 'https://docs.google.com/document/d/1exampleSupervisionForm2569/edit',
        mimeType: 'application/vnd.google-apps.document',
        fileSize: 0,
        publisher: 'ดร.นภาวรรณ เกียรติสกุล (งานนิเทศภายใน)',
        status: 'PUBLISHED',
        downloadCount: 54,
        createdAt: '2026-06-05T03:00:00.000Z',
        updatedAt: '2026-06-05T03:00:00.000Z',
        publishedAt: '2026-06-05T03:30:00.000Z',
        isDeleted: false,
        deletedAt: '',
      },
      {
        id: 'doc-007',
        title: 'คำสั่งแต่งตั้งคณะกรรมการดำเนินงานการสอบวัดผลปลายภาคเรียนที่ 1/2569',
        categoryId: 'cat-10',
        description: 'ร่างคำสั่งโรงเรียนเพื่อเตรียมเสนอผู้อำนวยการลงนาม (ฉบับร่าง - ยังไม่เผยแพร่)',
        academicYear: '2569',
        attachmentType: 'FILE',
        fileId: '1A2B3C4D5E6F_draft_order',
        fileName: 'ร่างคำสั่งสอบปลายภาค_1_2569.pdf',
        fileUrl: 'https://drive.google.com/file/d/1A2B3C4D5E6F_draft_order/view',
        mimeType: 'application/pdf',
        fileSize: 410000,
        publisher: 'นายธนพล วิชาการ (ผู้ดูแลระบบ)',
        status: 'DRAFT',
        downloadCount: 0,
        createdAt: '2026-09-10T04:00:00.000Z',
        updatedAt: '2026-09-10T04:00:00.000Z',
        publishedAt: '',
        isDeleted: false,
        deletedAt: '',
      },
      {
        id: 'doc-008',
        title: 'คู่มือการเขียนรายงานวิจัยในชั้นเรียน ฉบับปีการศึกษา 2568',
        categoryId: 'cat-09',
        description: 'เอกสารฉบับปีการศึกษาที่ผ่านมา (ย้ายไปรายการที่ถูกลบแบบ Soft Delete)',
        academicYear: '2568',
        attachmentType: 'FILE',
        fileId: '1A2B3C4D5E6F_research_2568',
        fileName: 'คู่มือวิจัยในชั้นเรียน_2568.pdf',
        fileUrl: 'https://drive.google.com/file/d/1A2B3C4D5E6F_research_2568/view',
        mimeType: 'application/pdf',
        fileSize: 1920000,
        publisher: 'ครูวิภาดา รักเรียน (งานวิจัยฯ)',
        status: 'DRAFT',
        downloadCount: 41,
        createdAt: '2025-06-15T03:00:00.000Z',
        updatedAt: '2026-05-01T03:00:00.000Z',
        publishedAt: '2025-06-15T04:00:00.000Z',
        isDeleted: true,
        deletedAt: '2026-05-01T03:00:00.000Z',
      },
      {
        id: 'doc-009',
        title: 'ตารางเรียนและตารางสอน ภาคเรียนที่ 1 ปีการศึกษา 2569 (ระดับมัธยมศึกษาตอนต้น-ปลาย)',
        categoryId: 'cat-08',
        description: 'ตารางสอนรวมทุกกลุ่มสาระการเรียนรู้และตารางการใช้ห้องปฏิบัติการประจำภาคเรียนที่ 1/2569',
        academicYear: '2569',
        attachmentType: 'FILE',
        fileId: '1A2B3C4D5E6F_timetable_2569',
        fileName: 'ตารางเรียนตารางสอน_1_2569.pdf',
        fileUrl: 'https://drive.google.com/file/d/1A2B3C4D5E6F_timetable_2569/view',
        mimeType: 'application/pdf',
        fileSize: 2140000,
        publisher: 'นางสาวกานดา ศรีสุข (เจ้าหน้าที่วิชาการ)',
        status: 'PUBLISHED',
        downloadCount: 162,
        createdAt: '2026-05-10T02:00:00.000Z',
        updatedAt: '2026-05-10T02:00:00.000Z',
        publishedAt: '2026-05-10T02:20:00.000Z',
        isDeleted: false,
        deletedAt: '',
      },
      {
        id: 'doc-010',
        title: 'แบบฟอร์มรายงานผลการวิจัยในชั้นเรียน (1 หน้าจบ) สำหรับครูผู้สอน',
        categoryId: 'cat-09',
        description: 'แบบฟอร์มสรุปรายงานการวิจัยในชั้นเรียนเพื่อพัฒนาผลสัมฤทธิ์ทางการเรียนรายภาคเรียน',
        academicYear: '2569',
        attachmentType: 'FILE',
        fileId: '1A2B3C4D5E6F_classroom_research_2569',
        fileName: 'แบบฟอร์มวิจัยในชั้นเรียน_2569.docx',
        fileUrl: 'https://drive.google.com/file/d/1A2B3C4D5E6F_classroom_research_2569/view',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: 298000,
        publisher: 'ครูวิภาดา รักเรียน (งานพัฒนาการสอน)',
        status: 'PUBLISHED',
        downloadCount: 89,
        createdAt: '2026-05-08T03:00:00.000Z',
        updatedAt: '2026-05-08T03:00:00.000Z',
        publishedAt: '2026-05-08T03:30:00.000Z',
        isDeleted: false,
        deletedAt: '',
      },
      {
        id: 'doc-011',
        title: 'คู่มือการวัดและประเมินผลการเรียนรู้ตามหลักสูตรแกนกลางฯ (ฉบับปรับปรุง)',
        categoryId: 'cat-11',
        description: 'แนวทางการออกข้อสอบ การกำหนดสัดส่วนคะแนน และการตัดสินผลการเรียนประจำปีการศึกษา 2569',
        academicYear: '2569',
        attachmentType: 'FILE',
        fileId: '1A2B3C4D5E6F_assessment_guide_2569',
        fileName: 'คู่มือการวัดและประเมินผล_2569.pdf',
        fileUrl: 'https://drive.google.com/file/d/1A2B3C4D5E6F_assessment_guide_2569/view',
        mimeType: 'application/pdf',
        fileSize: 3180000,
        publisher: 'ครูประเสริฐ มั่นคง (งานวัดและประเมินผล)',
        status: 'PUBLISHED',
        downloadCount: 112,
        createdAt: '2026-05-06T04:00:00.000Z',
        updatedAt: '2026-05-06T04:00:00.000Z',
        publishedAt: '2026-05-06T04:15:00.000Z',
        isDeleted: false,
        deletedAt: '',
      },
      {
        id: 'doc-012',
        title: 'แบบฟอร์มขออนุมัติจัดกิจกรรมพัฒนาผู้เรียนและทัศนศึกษาแหล่งเรียนรู้',
        categoryId: 'cat-06',
        description: 'แบบบันทึกข้อความขออนุญาตนำนักเรียนไปศึกษาแหล่งเรียนรู้นอกสถานศึกษาพร้อมบัญชีรายชื่อ',
        academicYear: '2569',
        attachmentType: 'FILE',
        fileId: '1A2B3C4D5E6F_activity_form_2569',
        fileName: 'แบบฟอร์มขออนุมัติกิจกรรมพัฒนาผู้เรียน.docx',
        fileUrl: 'https://drive.google.com/file/d/1A2B3C4D5E6F_activity_form_2569/view',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        fileSize: 245000,
        publisher: 'นางสาวกานดา ศรีสุข (เจ้าหน้าที่วิชาการ)',
        status: 'PUBLISHED',
        downloadCount: 64,
        createdAt: '2026-05-04T02:00:00.000Z',
        updatedAt: '2026-05-04T02:00:00.000Z',
        publishedAt: '2026-05-04T02:30:00.000Z',
        isDeleted: false,
        deletedAt: '',
      },
      {
        id: 'doc-013',
        title: 'ประกาศโรงเรียนเรื่องแนวปฏิบัติการส่งแผนการจัดการเรียนรู้และการตรวจสอบคุณภาพข้อสอบ',
        categoryId: 'cat-10',
        description: 'ประกาศกำหนดกรอบเวลาการส่งเอกสารวิชาการประจำภาคเรียนที่ 1 ปีการศึกษา 2569',
        academicYear: '2569',
        attachmentType: 'FILE',
        fileId: '1A2B3C4D5E6F_announcement_2569',
        fileName: 'ประกาศแนวปฏิบัติงานวิชาการ_2569.pdf',
        fileUrl: 'https://drive.google.com/file/d/1A2B3C4D5E6F_announcement_2569/view',
        mimeType: 'application/pdf',
        fileSize: 720000,
        publisher: 'นายธนพล วิชาการ (ผู้ดูแลระบบ)',
        status: 'PUBLISHED',
        downloadCount: 127,
        createdAt: '2026-05-02T03:00:00.000Z',
        updatedAt: '2026-05-02T03:00:00.000Z',
        publishedAt: '2026-05-02T03:15:00.000Z',
        isDeleted: false,
        deletedAt: '',
      },
      {
        id: 'doc-014',
        title: 'สื่อนำเสนอการประชุมชี้แจงงานวิชาการและระบบประกันคุณภาพภายใน (PowerPoint)',
        categoryId: 'cat-12',
        description: 'สไลด์สรุปตัวชี้วัดมาตรฐานการศึกษาและแนวทางการจัดเก็บหลักฐาน SAR ประจำปีการศึกษา 2568',
        academicYear: '2568',
        attachmentType: 'FILE',
        fileId: '1A2B3C4D5E6F_qa_slides_2568',
        fileName: 'ประชุมชี้แจงงานวิชาการ_SAR_2568.pptx',
        fileUrl: 'https://drive.google.com/file/d/1A2B3C4D5E6F_qa_slides_2568/view',
        mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        fileSize: 3560000,
        publisher: 'ครูสมชาย ใจดี (งานหลักสูตร)',
        status: 'PUBLISHED',
        downloadCount: 78,
        createdAt: '2025-05-20T03:00:00.000Z',
        updatedAt: '2025-05-20T03:00:00.000Z',
        publishedAt: '2025-05-20T03:30:00.000Z',
        isDeleted: false,
        deletedAt: '',
      },
    ];
  }

  private getCategoryMap(): Record<string, string> {
    const map: Record<string, string> = {};
    for (const c of this.categories) map[c.id] = c.name;
    return map;
  }

  private toPublicStaffUser(user: StaffUserRecord): PublicStaffUser {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private isSessionStillValid(rec: AdminSessionRecord, nowMs: number): boolean {
    if (rec.expiresAt <= nowMs) return false;
    if (rec.role === 'STAFF') {
      if (!rec.staffId) return false;
      const staff = this.staffUsers.find((u) => u.id === rec.staffId);
      if (!staff || !staff.isActive) return false;
      return rec.version === staff.tokenVersion;
    }
    return rec.version === this.tokenVersion;
  }

  private pruneExpiredSessions(nowMs: number): void {
    for (const [token, rec] of this.activeSessions.entries()) {
      if (!this.isSessionStillValid(rec, nowMs)) {
        this.activeSessions.delete(token);
      }
    }
  }

  private issueSessionToken(
    role: UserRole,
    displayName: string,
    staffMeta?: { staffId: string; username: string; tokenVersion: number },
  ): string {
    const nowMs = Date.now();
    this.pruneExpiredSessions(nowMs);
    const token = crypto.randomBytes(32).toString('hex');
    this.activeSessions.set(token, {
      role,
      displayName,
      staffId: staffMeta?.staffId,
      username: staffMeta?.username,
      expiresAt: nowMs + ADMIN_SESSION_TTL_MS,
      version: role === 'STAFF' && staffMeta ? staffMeta.tokenVersion : this.tokenVersion,
    });
    return token;
  }

  public getSession(token: string): AdminSessionRecord | null {
    const cleanToken = String(token || '').trim();
    if (!cleanToken) return null;
    const rec = this.activeSessions.get(cleanToken);
    if (!rec) return null;
    const nowMs = Date.now();
    if (!this.isSessionStillValid(rec, nowMs)) {
      this.activeSessions.delete(cleanToken);
      return null;
    }
    if (rec.role === 'STAFF' && rec.staffId) {
      const staff = this.staffUsers.find((u) => u.id === rec.staffId);
      if (staff) {
        rec.displayName = staff.displayName;
        rec.username = staff.username;
      }
    }
    return rec;
  }

  public verifyAdminToken(adminToken: string): boolean {
    const session = this.getSession(adminToken);
    return Boolean(session && session.role === 'ADMIN');
  }

  private requireSession(token: string): AdminSessionRecord {
    const session = this.getSession(token);
    if (!session) {
      throw new UnauthorizedAdminError('เซสชันหมดอายุหรือไม่มีสิทธิ์เข้าถึง กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
    }
    return session;
  }

  private requireAdminToken(adminToken: string): AdminSessionRecord {
    const session = this.requireSession(adminToken);
    if (session.role !== 'ADMIN') {
      throw new ForbiddenRoleError('สิทธิ์เจ้าหน้าที่กรอกข้อมูลไม่สามารถดำเนินการส่วนนี้ได้ (สงวนสิทธิ์เฉพาะผู้ดูแลระบบ)');
    }
    return session;
  }

  private formatAdminError(err: unknown, fallbackMsg: string): {
    success: false;
    unauthorized: boolean;
    forbidden: boolean;
    error: string;
  } {
    const isUnauthorized = err instanceof UnauthorizedAdminError;
    const isForbidden = err instanceof ForbiddenRoleError;
    return {
      success: false,
      unauthorized: isUnauthorized,
      forbidden: isForbidden,
      error: err instanceof Error ? err.message : fallbackMsg,
    };
  }

  public loginAdmin(
    passcode: string,
    clientKey = 'default',
    _requestedRole: UserRole = 'ADMIN',
    usernameInput = '',
  ) {
    const rateKey = `${clientKey}:AUTH`;
    const nowMs = Date.now();
    const rateRecord = this.loginFailures.get(rateKey);
    if (rateRecord && rateRecord.windowResetAt > nowMs && rateRecord.count >= MAX_LOGIN_FAILURES) {
      return {
        success: false,
        rateLimited: true,
        error: 'กรอกรหัสผ่านผิดเกินจำนวนครั้งที่กำหนด กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
      };
    }

    const cleanUsername = String(usernameInput || '').trim().slice(0, 120);
    if (!cleanUsername) {
      return { success: false, error: 'กรุณาระบุชื่อผู้ใช้' };
    }

    const input = String(passcode || '').trim();
    if (!input) {
      return { success: false, error: 'กรุณาระบุรหัสผ่าน' };
    }

    let resolvedRole: UserRole | null = null;
    let matchedStaff: StaffUserRecord | null = null;

    const userBuf = Buffer.from(cleanUsername.toLowerCase(), 'utf8');
    const expectedBuf = Buffer.from(this.adminUsername.toLowerCase(), 'utf8');
    const isAdminUser =
      userBuf.length === expectedBuf.length && crypto.timingSafeEqual(userBuf, expectedBuf);

    if (isAdminUser) {
      if (verifyPasscodeScrypt(input, this.passcodeSaltHex, this.passcodeHashHex)) {
        resolvedRole = 'ADMIN';
      }
    } else {
      const targetLower = cleanUsername.toLowerCase();
      const candidate = this.staffUsers.find((u) => u.username.toLowerCase() === targetLower);
      if (candidate && candidate.isActive) {
        if (verifyPasscodeScrypt(input, candidate.passwordSaltHex, candidate.passwordHashHex)) {
          resolvedRole = 'STAFF';
          matchedStaff = candidate;
        }
      }
    }

    if (!resolvedRole) {
      const nextCount =
        rateRecord && rateRecord.windowResetAt > nowMs ? rateRecord.count + 1 : 1;
      const nextReset =
        rateRecord && rateRecord.windowResetAt > nowMs
          ? rateRecord.windowResetAt
          : nowMs + LOGIN_RATE_WINDOW_MS;
      this.loginFailures.set(rateKey, { count: nextCount, windowResetAt: nextReset });
      return {
        success: false,
        error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง หรือบัญชีถูกปิดใช้งาน',
      };
    }

    this.loginFailures.delete(rateKey);
    const resolvedName =
      resolvedRole === 'ADMIN' ? this.adminUsername : (matchedStaff?.displayName || cleanUsername);
    const token =
      resolvedRole === 'STAFF' && matchedStaff
        ? this.issueSessionToken('STAFF', resolvedName, {
            staffId: matchedStaff.id,
            username: matchedStaff.username,
            tokenVersion: matchedStaff.tokenVersion,
          })
        : this.issueSessionToken('ADMIN', resolvedName);

    return {
      success: true,
      token,
      role: resolvedRole,
      username: resolvedRole === 'STAFF' && matchedStaff ? matchedStaff.username : this.adminUsername,
      displayName: resolvedName,
      expiresInSeconds: Math.floor(ADMIN_SESSION_TTL_MS / 1000),
      message:
        resolvedRole === 'STAFF'
          ? `เข้าสู่ระบบเจ้าหน้าที่กรอกข้อมูล (${resolvedName}) เรียบร้อยแล้ว`
          : `เข้าสู่ระบบผู้ดูแลระบบ (${resolvedName}) เรียบร้อยแล้ว`,
    };
  }

  public logoutAdmin(adminToken: string) {
    const cleanToken = String(adminToken || '').trim();
    if (cleanToken) {
      this.activeSessions.delete(cleanToken);
    }
    return { success: true, message: 'ออกจากระบบเรียบร้อยแล้ว' };
  }

  public changeAdminPasscode(adminToken: string, currentPasscode: string, newPasscode: string) {
    try {
      const session = this.requireAdminToken(adminToken);
      const curr = String(currentPasscode || '').trim();
      const next = String(newPasscode || '').trim();

      if (!curr) {
        return { success: false, error: 'กรุณาระบุรหัสผ่านผู้ดูแลระบบปัจจุบัน' };
      }
      if (next.length < 6 || next.length > 64) {
        return { success: false, error: 'รหัสผ่านใหม่ต้องมีความยาวระหว่าง 6 ถึง 64 ตัวอักษร' };
      }
      if (!verifyPasscodeScrypt(curr, this.passcodeSaltHex, this.passcodeHashHex)) {
        return { success: false, error: 'รหัสผ่านผู้ดูแลระบบปัจจุบันไม่ถูกต้อง' };
      }

      this.passcodeSaltHex = crypto.randomBytes(16).toString('hex');
      this.passcodeHashHex = hashPasscodeScrypt(next, this.passcodeSaltHex).toString('hex');
      this.tokenVersion += 1;
      for (const [tok, rec] of this.activeSessions.entries()) {
        if (rec.role === 'ADMIN') this.activeSessions.delete(tok);
      }

      const freshToken = this.issueSessionToken('ADMIN', session.displayName);
      return {
        success: true,
        token: freshToken,
        role: 'ADMIN' as UserRole,
        displayName: session.displayName,
        expiresInSeconds: Math.floor(ADMIN_SESSION_TTL_MS / 1000),
        message: 'เปลี่ยนรหัสผ่านผู้ดูแลระบบเรียบร้อยแล้ว',
      };
    } catch (err) {
      return this.formatAdminError(err, 'เปลี่ยนรหัสผ่านไม่สำเร็จ');
    }
  }

  public getStaffUsers(adminToken: string) {
    try {
      this.requireAdminToken(adminToken);
      return {
        success: true,
        staffUsers: this.staffUsers.map((u) => this.toPublicStaffUser(u)),
      };
    } catch (err) {
      return this.formatAdminError(err, 'ไม่สามารถโหลดรายชื่อเจ้าหน้าที่กรอกข้อมูลได้');
    }
  }

  public saveStaffUser(adminToken: string, payload: SaveStaffUserInput) {
    try {
      this.requireAdminToken(adminToken);
      const editId = String(payload?.id || '').trim();
      const username = String(payload?.username || '').trim();
      const displayName = String(payload?.displayName || '').trim().slice(0, 120);
      const password = String(payload?.password || '').trim();

      if (!isValidStaffUsername(username)) {
        return {
          success: false,
          error: 'ชื่อผู้ใช้ต้องมีความยาว 3–40 ตัวอักษร และห้ามมีช่องว่างหรืออักขระพิเศษ (< > " \' &)',
        };
      }
      if (!displayName) {
        return { success: false, error: 'กรุณาระบุชื่อ-สกุล หรือเครดิตผู้บันทึกข้อมูล' };
      }
      if (username.toLowerCase() === this.adminUsername.toLowerCase()) {
        return { success: false, error: 'ไม่สามารถใช้ชื่อผู้ใช้เดียวกับผู้ดูแลระบบได้' };
      }

      const duplicate = this.staffUsers.some(
        (u) => u.username.toLowerCase() === username.toLowerCase() && u.id !== editId,
      );
      if (duplicate) {
        return { success: false, error: `มีชื่อผู้ใช้ "${username}" อยู่ในระบบแล้ว` };
      }

      const nowIso = new Date().toISOString();
      if (editId) {
        const existing = this.staffUsers.find((u) => u.id === editId);
        if (!existing) {
          return { success: false, error: 'ไม่พบบัญชีเจ้าหน้าที่กรอกข้อมูลที่ต้องการแก้ไข' };
        }
        if (password && (password.length < 6 || password.length > 64)) {
          return { success: false, error: 'รหัสผ่านต้องมีความยาวระหว่าง 6 ถึง 64 ตัวอักษร' };
        }

        existing.username = username;
        existing.displayName = displayName;
        existing.updatedAt = nowIso;
        if (password) {
          existing.passwordSaltHex = crypto.randomBytes(16).toString('hex');
          existing.passwordHashHex = hashPasscodeScrypt(password, existing.passwordSaltHex).toString('hex');
          existing.tokenVersion += 1;
          for (const [tok, rec] of this.activeSessions.entries()) {
            if (rec.role === 'STAFF' && rec.staffId === existing.id) {
              this.activeSessions.delete(tok);
            }
          }
        }

        return {
          success: true,
          id: existing.id,
          staffUsers: this.staffUsers.map((u) => this.toPublicStaffUser(u)),
          message: password
            ? `อัปเดตข้อมูลและเปลี่ยนรหัสผ่านของ "${username}" เรียบร้อยแล้ว`
            : `อัปเดตข้อมูลบัญชีเจ้าหน้าที่ "${username}" เรียบร้อยแล้ว`,
        };
      }

      if (this.staffUsers.length >= 30) {
        return { success: false, error: 'จำนวนบัญชีเจ้าหน้าที่ถึงขีดจำกัดสูงสุดของระบบแล้ว (30 บัญชี)' };
      }
      if (password.length < 6 || password.length > 64) {
        return { success: false, error: 'กรุณากำหนดรหัสผ่านความยาวระหว่าง 6 ถึง 64 ตัวอักษร' };
      }

      const saltHex = crypto.randomBytes(16).toString('hex');
      const hashHex = hashPasscodeScrypt(password, saltHex).toString('hex');
      const newUser: StaffUserRecord = {
        id: this.nextId('staff'),
        username,
        displayName,
        passwordSaltHex: saltHex,
        passwordHashHex: hashHex,
        isActive: true,
        tokenVersion: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.staffUsers.unshift(newUser);
      return {
        success: true,
        id: newUser.id,
        staffUsers: this.staffUsers.map((u) => this.toPublicStaffUser(u)),
        message: `สร้างบัญชีเจ้าหน้าที่กรอกข้อมูล "${username}" เรียบร้อยแล้ว`,
      };
    } catch (err) {
      return this.formatAdminError(err, 'บันทึกบัญชีเจ้าหน้าที่ไม่สำเร็จ');
    }
  }

  public toggleStaffUserStatus(adminToken: string, staffId: string, isActive: boolean) {
    try {
      this.requireAdminToken(adminToken);
      const target = this.staffUsers.find((u) => u.id === staffId);
      if (!target) {
        return { success: false, error: 'ไม่พบบัญชีเจ้าหน้าที่กรอกข้อมูลที่ต้องการเปลี่ยนสถานะ' };
      }
      target.isActive = Boolean(isActive);
      target.updatedAt = new Date().toISOString();
      if (!target.isActive) {
        target.tokenVersion += 1;
        for (const [tok, rec] of this.activeSessions.entries()) {
          if (rec.role === 'STAFF' && rec.staffId === target.id) {
            this.activeSessions.delete(tok);
          }
        }
      }
      return {
        success: true,
        staffUsers: this.staffUsers.map((u) => this.toPublicStaffUser(u)),
        message: target.isActive
          ? `เปิดใช้งานบัญชี "${target.username}" เรียบร้อยแล้ว`
          : `ปิดใช้งานบัญชี "${target.username}" และยกเลิกเซสชันที่ค้างอยู่แล้ว`,
      };
    } catch (err) {
      return this.formatAdminError(err, 'เปลี่ยนสถานะบัญชีเจ้าหน้าที่ไม่สำเร็จ');
    }
  }

  public deleteStaffUser(adminToken: string, staffId: string) {
    try {
      this.requireAdminToken(adminToken);
      const idx = this.staffUsers.findIndex((u) => u.id === staffId);
      if (idx === -1) {
        return { success: false, error: 'ไม่พบบัญชีเจ้าหน้าที่กรอกข้อมูลที่ต้องการลบ' };
      }
      const [removed] = this.staffUsers.splice(idx, 1);
      for (const [tok, rec] of this.activeSessions.entries()) {
        if (rec.role === 'STAFF' && rec.staffId === removed.id) {
          this.activeSessions.delete(tok);
        }
      }
      return {
        success: true,
        staffUsers: this.staffUsers.map((u) => this.toPublicStaffUser(u)),
        message: `ลบบัญชีเจ้าหน้าที่ "${removed.username}" เรียบร้อยแล้ว (เอกสารเดิมที่บันทึกไว้ยังคงอยู่)`,
      };
    } catch (err) {
      return this.formatAdminError(err, 'ลบบัญชีเจ้าหน้าที่ไม่สำเร็จ');
    }
  }

  public getPublicInitialData() {
    const catMap = this.getCategoryMap();
    const publishedDocs = this.documents
      .filter((d) => d.status === 'PUBLISHED' && !d.isDeleted)
      .sort((a, b) => Date.parse(b.publishedAt || b.createdAt) - Date.parse(a.publishedAt || a.createdAt))
      .map((d) => {
        const links = buildDocumentLinkMeta(d);
        return {
          id: d.id,
          title: d.title,
          categoryId: d.categoryId,
          categoryName: catMap[d.categoryId] || 'เอกสารอื่น ๆ',
          description: d.description,
          academicYear: d.academicYear,
          attachmentType: d.attachmentType,
          fileName: d.fileName,
          mimeType: d.mimeType,
          fileSize: d.fileSize,
          viewUrl: links.viewUrl,
          downloadUrl: links.downloadUrl,
          canDirectDownload: links.canDirectDownload,
          publisher: d.publisher || 'กลุ่มบริหารงานวิชาการ',
          downloadCount: d.downloadCount,
          publishedAt: d.publishedAt || d.createdAt,
        };
      });

    const activeCategories = this.categories
      .filter((c) => c.isActive)
      .map((c) => ({ id: c.id, name: c.name }));

    const totalDownloadClicks = publishedDocs.reduce((sum, d) => sum + d.downloadCount, 0);

    const yearSet = new Set<string>();
    for (const item of this.academicYears) {
      if (item.isActive) yearSet.add(item.year);
    }
    for (const doc of publishedDocs) {
      if (doc.academicYear) yearSet.add(doc.academicYear);
    }
    const publicAcademicYears = Array.from(yearSet).sort((a, b) => Number(b) - Number(a));

    return {
      success: true,
      settings: { ...this.settings },
      categories: activeCategories,
      academicYears: publicAcademicYears,
      documents: publishedDocs,
      summary: {
        publishedDocumentsCount: publishedDocs.length,
        categoriesCount: activeCategories.length,
        totalDownloadClicks,
      },
    };
  }

  public recordDownloadClick(docId: string) {
    const doc = this.documents.find((d) => d.id === docId);
    if (!doc || doc.isDeleted || doc.status !== 'PUBLISHED') {
      return { success: false, error: 'เอกสารนี้ยังไม่ได้เผยแพร่หรือถูกปิดการเข้าถึงแล้ว' };
    }
    doc.downloadCount += 1;
    const links = buildDocumentLinkMeta(doc);
    return {
      success: true,
      docId: doc.id,
      downloadCount: doc.downloadCount,
      viewUrl: links.viewUrl,
      downloadUrl: links.downloadUrl,
      canDirectDownload: links.canDirectDownload,
      warning:
        doc.attachmentType === 'URL'
          ? 'ไฟล์นี้อยู่บนลิงก์ภายนอก ระบบไม่สามารถควบคุมสิทธิ์การเข้าถึงของเจ้าของไฟล์ภายนอกได้'
          : '',
    };
  }

  public getAdminDashboardData(adminToken: string) {
    try {
      const session = this.requireSession(adminToken);
      const catMap = this.getCategoryMap();
      const visibleDocs =
        session.role === 'STAFF'
          ? this.documents.filter((d) => !d.isDeleted)
          : this.documents;
      const docs = [...visibleDocs]
        .sort((a, b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt))
        .map((d) => {
          const links = buildDocumentLinkMeta(d);
          return {
            ...d,
            categoryName: catMap[d.categoryId] || 'เอกสารอื่น ๆ',
            ...links,
          };
        });

      return {
        success: true,
        role: session.role,
        displayName: session.displayName,
        settings: { ...this.settings },
        categories: this.categories.map((c) => ({ ...c })),
        academicYears: this.academicYears.map((y) => ({ ...y })),
        staffUsers: session.role === 'ADMIN' ? this.staffUsers.map((u) => this.toPublicStaffUser(u)) : [],
        documents: docs,
      };
    } catch (err) {
      return this.formatAdminError(err, 'ไม่มีสิทธิ์เข้าถึง');
    }
  }

  public saveDocument(adminToken: string, payload: SaveDocumentInput) {
    try {
      const session = this.requireSession(adminToken);
      const isEdit = Boolean(payload.id && String(payload.id).trim());
      if (isEdit && session.role !== 'ADMIN') {
        throw new ForbiddenRoleError('สิทธิ์เจ้าหน้าที่กรอกข้อมูลสามารถเพิ่มเอกสารใหม่ได้เท่านั้น ไม่สามารถแก้ไขเอกสารเดิมได้');
      }

      if (payload.requestId && this.processedRequestIds.has(payload.requestId)) {
        return {
          success: false,
          duplicate: true,
          error: 'คำขอนี้ถูกประมวลผลไปแล้ว กรุณาตรวจสอบรายการเอกสารล่าสุด',
        };
      }

      const title = String(payload.title || '').trim();
      const categoryId = String(payload.categoryId || '').trim();
      const description = String(payload.description || '').trim();
      const academicYear = String(payload.academicYear || '').trim();
      const recordedBy = String(payload.recordedBy || '').trim().slice(0, 120);
      const status = payload.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT';

      if (!title) return { success: false, error: 'กรุณาระบุชื่อเอกสาร' };
      if (!this.categories.some((c) => c.id === categoryId)) {
        return { success: false, error: 'กรุณาเลือกหมวดหมู่เอกสารที่ถูกต้อง' };
      }

      const nowIso = new Date().toISOString();
      const existing = isEdit ? this.documents.find((d) => d.id === payload.id) : undefined;
      if (isEdit && !existing) {
        return { success: false, error: 'ไม่พบเอกสารที่ต้องการแก้ไขในฐานข้อมูล' };
      }
      if (existing?.isDeleted) {
        return { success: false, error: 'ไม่สามารถแก้ไขเอกสารที่ถูกลบได้ กรุณากู้คืนเอกสารก่อน' };
      }

      let attachmentType: 'FILE' | 'URL' = existing ? existing.attachmentType : 'FILE';
      let fileId = existing ? existing.fileId : '';
      let fileName = existing ? existing.fileName : '';
      let fileUrl = existing ? existing.fileUrl : '';
      let mimeType = existing ? existing.mimeType : '';
      let fileSize = existing ? existing.fileSize : 0;

      if (payload.attachmentType === 'FILE' && payload.fileData?.base64Data) {
        const approxBytes = Math.floor((payload.fileData.base64Data.length * 3) / 4);
        const check = validateUploadFileMeta(payload.fileData.fileName, approxBytes, this.settings.maxFileSizeMb);
        if (!check.valid) {
          return { success: false, error: check.error };
        }
        const newFileId = this.nextId('drv');
        attachmentType = 'FILE';
        fileId = newFileId;
        fileName = payload.fileData.fileName;
        fileUrl = `https://drive.google.com/file/d/${newFileId}/view`;
        mimeType = payload.fileData.mimeType || check.resolvedMime || 'application/octet-stream';
        fileSize = approxBytes;
      } else if (payload.attachmentType === 'URL' && payload.externalUrl) {
        const cleanUrl = payload.externalUrl.trim();
        if (!isSafeHttpsUrl(cleanUrl)) {
          return { success: false, error: 'กรุณาระบุลิงก์เอกสารที่ขึ้นต้นด้วย https:// และเป็น URL ที่ถูกต้องปลอดภัย' };
        }
        attachmentType = 'URL';
        fileId = '';
        fileName = cleanUrl.includes('docs.google.com') ? 'Google Docs / Workspace' : 'ลิงก์เอกสารภายนอก (HTTPS)';
        fileUrl = cleanUrl;
        mimeType = 'text/uri-list';
        fileSize = 0;
      } else if (!isEdit) {
        return { success: false, error: 'กรุณาอัปโหลดไฟล์เอกสาร หรือระบุลิงก์เอกสาร (HTTPS)' };
      }

      if (isEdit && existing) {
        existing.title = title;
        existing.categoryId = categoryId;
        existing.description = description;
        existing.academicYear = academicYear;
        existing.attachmentType = attachmentType;
        existing.fileId = fileId;
        existing.fileName = fileName;
        existing.fileUrl = fileUrl;
        existing.mimeType = mimeType;
        existing.fileSize = fileSize;
        if (recordedBy) {
          existing.publisher = recordedBy;
        }
        existing.status = status;
        existing.updatedAt = nowIso;
        if (status === 'PUBLISHED' && !existing.publishedAt) {
          existing.publishedAt = nowIso;
        }
        if (payload.requestId) this.processedRequestIds.add(payload.requestId);
        return { success: true, id: existing.id, message: 'บันทึกการแก้ไขเอกสารเรียบร้อยแล้ว' };
      }

      const finalRecorder = recordedBy || session.displayName || 'ผู้ดูแลระบบ';
      const newDoc: DocumentRecord = {
        id: this.nextId('doc'),
        title,
        categoryId,
        description,
        academicYear,
        attachmentType,
        fileId,
        fileName,
        fileUrl,
        mimeType,
        fileSize,
        publisher: finalRecorder,
        status,
        downloadCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
        publishedAt: status === 'PUBLISHED' ? nowIso : '',
        isDeleted: false,
        deletedAt: '',
      };
      this.documents.unshift(newDoc);
      if (payload.requestId) this.processedRequestIds.add(payload.requestId);
      return { success: true, id: newDoc.id, publisher: finalRecorder, message: 'เพิ่มเอกสารใหม่เรียบร้อยแล้ว' };
    } catch (err) {
      return this.formatAdminError(err, 'บันทึกเอกสารไม่สำเร็จ');
    }
  }

  public bulkImportDocuments(
    adminToken: string,
    payload: { requestId?: string; items?: BulkImportRowInput[] },
  ) {
    try {
      const session = this.requireSession(adminToken);
      if (!payload || !Array.isArray(payload.items)) {
        return { success: false, error: 'ข้อมูลสำหรับนำเข้าเอกสารเป็นชุดไม่ถูกต้อง' };
      }

      const requestId = String(payload.requestId || '').trim();
      if (requestId && this.processedRequestIds.has(requestId)) {
        return {
          success: false,
          duplicate: true,
          error: 'คำขอนำเข้าชุดนี้ถูกประมวลผลไปแล้ว กรุณาตรวจสอบรายการเอกสารล่าสุด',
        };
      }

      if (payload.items.length === 0) {
        return { success: false, error: 'ไม่พบรายการเอกสารสำหรับนำเข้า' };
      }
      if (payload.items.length > 200) {
        return { success: false, error: 'สามารถนำเข้าได้สูงสุดครั้งละ 200 รายการ กรุณาแบ่งไฟล์เป็นชุดย่อย' };
      }

      const catById = new Map(this.categories.map((c) => [c.id, c]));
      const catByName = new Map(this.categories.map((c) => [c.name.trim().toLowerCase(), c]));
      const nowIso = new Date().toISOString();
      const created: DocumentRecord[] = [];
      const rowErrors: Array<{ rowNumber: number; message: string }> = [];

      payload.items.forEach((raw, idx) => {
        const rowNum = Number(raw?.rowNumber) || idx + 2;
        const title = String(raw?.title || '').trim().slice(0, 250);
        const catInput = String(raw?.categoryNameOrId || raw?.categoryId || raw?.categoryName || '').trim();
        const externalUrl = String(raw?.externalUrl || raw?.fileUrl || '').trim().slice(0, 2000);
        const academicYear = String(raw?.academicYear || '').trim().slice(0, 20);
        const description = String(raw?.description || '').trim().slice(0, 2000);
        const rawStatus = String(raw?.status || '').trim();
        const recordedBy = String(raw?.recordedBy || raw?.publisher || '').trim().slice(0, 120);

        if (!title) {
          rowErrors.push({ rowNumber: rowNum, message: 'ไม่ได้ระบุชื่อเอกสาร' });
          return;
        }

        const matchedCat = catById.get(catInput) || catByName.get(catInput.toLowerCase());
        if (!matchedCat) {
          rowErrors.push({ rowNumber: rowNum, message: `ไม่พบหมวดหมู่ "${catInput || '-'}" ในระบบ` });
          return;
        }

        if (!externalUrl || !isSafeHttpsUrl(externalUrl)) {
          rowErrors.push({ rowNumber: rowNum, message: 'ลิงก์เอกสารต้องขึ้นต้นด้วย https:// และเป็น URL ที่ปลอดภัย' });
          return;
        }

        if (academicYear && !isValidAcademicYear(academicYear)) {
          rowErrors.push({ rowNumber: rowNum, message: `ปีการศึกษา "${academicYear}" ต้องเป็น พ.ศ. 4 หลัก (2500–2699)` });
          return;
        }

        const upperStatus = rawStatus.toUpperCase();
        const finalStatus: 'DRAFT' | 'PUBLISHED' =
          upperStatus === 'PUBLISHED' || rawStatus === 'เผยแพร่' ? 'PUBLISHED' : 'DRAFT';
        const lowerUrl = externalUrl.toLowerCase();
        const driveId = extractGoogleDriveFileId(externalUrl);
        const displayName = lowerUrl.includes('docs.google.com/document')
          ? 'Google Docs'
          : lowerUrl.includes('docs.google.com/spreadsheets')
            ? 'Google Sheets'
            : lowerUrl.includes('docs.google.com/presentation')
              ? 'Google Slides'
              : lowerUrl.includes('drive.google.com')
                ? 'Google Drive File'
                : 'ลิงก์เอกสารภายนอก (HTTPS)';
        const mimeType = lowerUrl.includes('docs.google.com/document')
          ? 'application/vnd.google-apps.document'
          : lowerUrl.includes('docs.google.com/spreadsheets')
            ? 'application/vnd.google-apps.spreadsheet'
            : lowerUrl.includes('docs.google.com/presentation')
              ? 'application/vnd.google-apps.presentation'
              : lowerUrl.includes('drive.google.com')
                ? 'application/vnd.google-apps.file'
                : 'text/uri-list';

        created.push({
          id: this.nextId('doc'),
          title,
          categoryId: matchedCat.id,
          description,
          academicYear,
          attachmentType: 'URL',
          fileId: driveId,
          fileName: displayName,
          fileUrl: externalUrl,
          mimeType,
          fileSize: 0,
          publisher: recordedBy || session.displayName || 'ผู้ดูแลระบบ',
          status: finalStatus,
          downloadCount: 0,
          createdAt: nowIso,
          updatedAt: nowIso,
          publishedAt: finalStatus === 'PUBLISHED' ? nowIso : '',
          isDeleted: false,
          deletedAt: '',
        });
      });

      if (created.length === 0) {
        return {
          success: false,
          importedCount: 0,
          skippedCount: rowErrors.length,
          errors: rowErrors.slice(0, 50),
          error: 'ไม่มีรายการที่ผ่านการตรวจสอบสำหรับนำเข้า กรุณาแก้ไขข้อมูลในไฟล์ CSV แล้วลองใหม่',
        };
      }

      this.documents.unshift(...created);
      if (requestId) this.processedRequestIds.add(requestId);

      return {
        success: true,
        importedCount: created.length,
        skippedCount: rowErrors.length,
        errors: rowErrors.slice(0, 50),
        message:
          rowErrors.length > 0
            ? `นำเข้าเอกสารสำเร็จ ${created.length} รายการ (ข้ามรายการที่ไม่สมบูรณ์ ${rowErrors.length} แถว)`
            : `นำเข้าเอกสารเป็นชุดสำเร็จทั้งหมด ${created.length} รายการ`,
      };
    } catch (err) {
      return this.formatAdminError(err, 'นำเข้าเอกสารเป็นชุดไม่สำเร็จ');
    }
  }

  public toggleDocumentStatus(adminToken: string, docId: string, targetStatus: 'DRAFT' | 'PUBLISHED') {
    try {
      this.requireAdminToken(adminToken);
      const doc = this.documents.find((d) => d.id === docId);
      if (!doc || doc.isDeleted) {
        return { success: false, error: 'ไม่พบเอกสารที่ต้องการเปลี่ยนสถานะ' };
      }
      const nowIso = new Date().toISOString();
      doc.status = targetStatus;
      doc.updatedAt = nowIso;
      if (targetStatus === 'PUBLISHED' && !doc.publishedAt) {
        doc.publishedAt = nowIso;
      }
      return {
        success: true,
        message: targetStatus === 'PUBLISHED'
          ? 'เผยแพร่เอกสารเรียบร้อยแล้ว'
          : 'ปรับสถานะเป็นฉบับร่างและยกเลิกการเผยแพร่แล้ว',
      };
    } catch (err) {
      return this.formatAdminError(err, 'เปลี่ยนสถานะไม่สำเร็จ');
    }
  }

  public softDeleteDocument(adminToken: string, docId: string) {
    try {
      this.requireAdminToken(adminToken);
      const doc = this.documents.find((d) => d.id === docId);
      if (!doc) return { success: false, error: 'ไม่พบเอกสารที่ต้องการลบ' };
      const nowIso = new Date().toISOString();
      doc.isDeleted = true;
      doc.deletedAt = nowIso;
      doc.updatedAt = nowIso;
      return { success: true, message: 'ลบเอกสารเรียบร้อยแล้ว (สามารถกู้คืนได้จากรายการที่ถูกลบ)' };
    } catch (err) {
      return this.formatAdminError(err, 'ลบเอกสารไม่สำเร็จ');
    }
  }

  public restoreDocument(adminToken: string, docId: string) {
    try {
      this.requireAdminToken(adminToken);
      const doc = this.documents.find((d) => d.id === docId);
      if (!doc) return { success: false, error: 'ไม่พบเอกสารที่ต้องการกู้คืน' };
      doc.isDeleted = false;
      doc.deletedAt = '';
      doc.status = 'DRAFT';
      doc.updatedAt = new Date().toISOString();
      return {
        success: true,
        message: 'กู้คืนเอกสารเป็นฉบับร่างเรียบร้อยแล้ว กรุณาตรวจสอบก่อนเผยแพร่อีกครั้ง',
      };
    } catch (err) {
      return this.formatAdminError(err, 'กู้คืนเอกสารไม่สำเร็จ');
    }
  }

  public saveCategory(adminToken: string, payload: { id?: string; name: string }) {
    try {
      this.requireAdminToken(adminToken);
      const name = String(payload.name || '').trim();
      if (!name) return { success: false, error: 'กรุณาระบุชื่อหมวดหมู่' };
      const duplicate = this.categories.some(
        (c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== payload.id,
      );
      if (duplicate) return { success: false, error: 'มีชื่อหมวดหมู่นี้อยู่ในระบบแล้ว' };

      const nowIso = new Date().toISOString();
      if (payload.id) {
        const cat = this.categories.find((c) => c.id === payload.id);
        if (!cat) return { success: false, error: 'ไม่พบหมวดหมู่ที่ต้องการแก้ไข' };
        cat.name = name;
        cat.updatedAt = nowIso;
        return { success: true, message: 'แก้ไขชื่อหมวดหมู่เรียบร้อยแล้ว' };
      }

      const newCat: CategoryRecord = {
        id: this.nextId('cat'),
        name,
        isActive: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.categories.push(newCat);
      return { success: true, id: newCat.id, message: 'เพิ่มหมวดหมู่ใหม่เรียบร้อยแล้ว' };
    } catch (err) {
      return this.formatAdminError(err, 'บันทึกหมวดหมู่ไม่สำเร็จ');
    }
  }

  public toggleCategoryStatus(adminToken: string, categoryId: string, isActive: boolean) {
    try {
      this.requireAdminToken(adminToken);
      const cat = this.categories.find((c) => c.id === categoryId);
      if (!cat) return { success: false, error: 'ไม่พบหมวดหมู่ที่ต้องการเปลี่ยนสถานะ' };
      cat.isActive = Boolean(isActive);
      cat.updatedAt = new Date().toISOString();
      return {
        success: true,
        message: cat.isActive ? 'เปิดใช้งานหมวดหมู่แล้ว' : 'ปิดใช้งานหมวดหมู่แล้ว (เอกสารเดิมยังคงอยู่)',
      };
    } catch (err) {
      return this.formatAdminError(err, 'เปลี่ยนสถานะหมวดหมู่ไม่สำเร็จ');
    }
  }

  public saveAcademicYear(adminToken: string, payload: { year: string }) {
    try {
      this.requireAdminToken(adminToken);
      const yearStr = String(payload?.year || '').trim();
      if (!isValidAcademicYear(yearStr)) {
        return {
          success: false,
          error: 'กรุณาระบุปีการศึกษาเป็นตัวเลข พ.ศ. 4 หลัก (ตั้งแต่ 2500 ถึง 2699)',
        };
      }
      if (this.academicYears.some((y) => y.year === yearStr)) {
        return { success: false, error: `มีปีการศึกษา ${yearStr} อยู่ในระบบแล้ว` };
      }

      this.academicYears.push({ year: yearStr, isActive: true });
      this.academicYears.sort((a, b) => Number(b.year) - Number(a.year));
      return {
        success: true,
        year: yearStr,
        academicYears: this.academicYears.map((y) => ({ ...y })),
        message: `เพิ่มปีการศึกษา ${yearStr} เรียบร้อยแล้ว`,
      };
    } catch (err) {
      return this.formatAdminError(err, 'เพิ่มปีการศึกษาไม่สำเร็จ');
    }
  }

  public toggleAcademicYearStatus(adminToken: string, year: string, isActive: boolean) {
    try {
      this.requireAdminToken(adminToken);
      const yearStr = String(year || '').trim();
      const target = this.academicYears.find((y) => y.year === yearStr);
      if (!target) {
        return { success: false, error: 'ไม่พบปีการศึกษาที่ต้องการเปลี่ยนสถานะ' };
      }
      target.isActive = Boolean(isActive);
      return {
        success: true,
        academicYears: this.academicYears.map((y) => ({ ...y })),
        message: target.isActive
          ? `เปิดใช้งานปีการศึกษา ${yearStr} แล้ว`
          : `ปิดใช้งานปีการศึกษา ${yearStr} แล้ว (เอกสารเดิมยังคงอยู่)`,
      };
    } catch (err) {
      return this.formatAdminError(err, 'เปลี่ยนสถานะปีการศึกษาไม่สำเร็จ');
    }
  }

  public exportDocumentsCsv(adminToken: string) {
    try {
      this.requireAdminToken(adminToken);
      const catMap = this.getCategoryMap();
      const headers = [
        'รหัสเอกสาร', 'ชื่อเอกสาร', 'หมวดหมู่', 'รายละเอียด', 'ปีการศึกษา',
        'รูปแบบไฟล์', 'รหัสไฟล์ Google Drive', 'ชื่อไฟล์', 'ลิงก์เอกสาร',
        'ประเภทไฟล์ (MIME)', 'ขนาดไฟล์ (ไบต์)', 'ผู้บันทึก', 'สถานะ',
        'จำนวนครั้งที่กดดาวน์โหลด', 'วันที่สร้าง', 'วันที่แก้ไขล่าสุด',
        'วันที่เผยแพร่', 'สถานะการลบ', 'วันที่ลบ',
      ];
      const rows = this.documents.map((d) => [
        d.id, d.title, catMap[d.categoryId] || 'ไม่ระบุหมวดหมู่', d.description, d.academicYear,
        d.attachmentType, d.fileId, d.fileName, d.fileUrl, d.mimeType, d.fileSize,
        d.publisher, d.status === 'PUBLISHED' ? 'เผยแพร่' : 'ฉบับร่าง', d.downloadCount,
        d.createdAt, d.updatedAt, d.publishedAt, d.isDeleted ? 'ถูกลบ' : 'ปกติ', d.deletedAt,
      ]);
      const csvLines = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))];
      const dateStamp = new Date().toISOString().slice(0, 10);
      return {
        success: true,
        filename: `academic_documents_${dateStamp}.csv`,
        mimeType: 'text/csv;charset=utf-8;',
        content: `\uFEFF${csvLines.join('\r\n')}`,
        notice: 'ไฟล์ CSV นี้เป็นการส่งออกข้อมูลรายการเอกสาร (Metadata) ไม่ใช่การสำรองไฟล์แนบใน Google Drive',
      };
    } catch (err) {
      return this.formatAdminError(err, 'ส่งออก CSV ไม่สำเร็จ');
    }
  }

  public exportBackupJson(adminToken: string) {
    try {
      this.requireAdminToken(adminToken);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const payload = {
        exportedAt: new Date().toISOString(),
        timezone: 'Asia/Bangkok',
        notice: 'ไฟล์ JSON นี้เป็นการส่งออกข้อมูลรายการเอกสาร หมวดหมู่ ปีการศึกษา และการตั้งค่าสาธารณะเท่านั้น ไม่ได้รวมเนื้อหาไฟล์แนบจริงใน Google Drive',
        settings: { ...this.settings },
        categories: this.categories,
        academicYears: this.academicYears,
        documents: this.documents,
      };
      return {
        success: true,
        filename: `academic_backup_${dateStamp}.json`,
        mimeType: 'application/json;charset=utf-8;',
        content: JSON.stringify(payload, null, 2),
        notice: payload.notice,
      };
    } catch (err) {
      return this.formatAdminError(err, 'ส่งออก JSON ไม่สำเร็จ');
    }
  }
}
