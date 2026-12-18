export interface InstallStep {
  step: number;
  title: string;
  details: string[];
  tip?: string;
}

export interface MaintenanceTopic {
  title: string;
  steps: string[];
}

export interface TroubleshootingItem {
  problem: string;
  cause: string;
  solution: string[];
}

export interface AcceptanceItem {
  id: string;
  label: string;
  category: 'responsive' | 'crud' | 'security' | 'persistence' | 'export';
  verificationStatus: 'code-and-preview-verified' | 'requires-real-gas-test';
  note: string;
}

export const SYSTEM_OVERVIEW_ITEMS = [
  {
    title: 'โครงสร้างโค้ดเพียง 2 ไฟล์ (Simple & Easy to Maintain)',
    description:
      'ประกอบด้วย Code.gs (Backend + ฐานข้อมูล + สิทธิ์ Google Drive) และ index.html (รวม HTML5, Bootstrap 5.3, Bootstrap Icons, CSS3, Sarabun และ Vanilla JS ไว้ในไฟล์เดียว) เผยแพร่ตรงผ่าน Google Apps Script Web App โดยไม่ต้องเช่า Hosting ภายนอก',
  },
  {
    title: 'ฐานข้อมูลกลาง Google Sheets 3 ชีต + Google Drive',
    description:
      'จัดเก็บรายการเอกสารในชีต DOCUMENTS (19 คอลัมน์), หมวดหมู่ในชีต CATEGORIES (16 หมวดหมู่เริ่มต้น) และการตั้งค่าสาธารณะในชีต SETTINGS ส่วนไฟล์แนบจริงเก็บในโฟลเดอร์ Google Drive ส่วนตัว ไม่เก็บไฟล์ Base64 ลงในชีต และไม่ใช้ LocalStorage เป็นฐานข้อมูลหลัก',
  },
  {
    title: 'ความปลอดภัยระดับ Backend Passcode + Token Session',
    description:
      'ตรวจสอบรหัสผ่านผู้ดูแลระบบฝั่ง Backend ด้วย Salted Hash (Script Properties) พร้อมระบบจำกัดจำนวนครั้งที่กรอกผิด ออก Session Token อายุ 2 ชั่วโมงสำหรับทุกคำสั่งจัดการข้อมูล เปลี่ยนรหัสผ่านได้จากหน้าผู้ดูแลระบบ พร้อมป้องกัน XSS, URL อันตราย และ Formula Injection ใน Sheets/CSV',
  },
  {
    title: 'ป้องกันข้อมูลสูญหายและการเขียนซ้ำ',
    description:
      'ใช้ LockService ป้องกันการเขียนพร้อมกัน, UUID สำหรับรหัสเอกสาร, CacheService Request ID ป้องกันกดบันทึกซ้ำ, ลบไฟล์ตกค้างอัตโนมัติหากบันทึกชีตไม่สำเร็จ และลบแบบ Soft Delete พร้อมกู้คืนกลับมาเป็นฉบับร่างก่อนเสมอ',
  },
];

export const INSTALLATION_STEPS: InstallStep[] = [
  {
    step: 1,
    title: 'สร้าง Google Sheets เป็นฐานข้อมูลกลาง',
    details: [
      'เข้าสู่ระบบด้วยบัญชี Google Workspace ของโรงเรียน (เช่น academic@rpk51.ac.th)',
      'ไปที่ Google Drive แล้วกดปุ่ม “+ ใหม่” (New) → เลือก “Google ชีต” (Google Sheets)',
      'ตั้งชื่อไฟล์ด้านบนซ้ายว่า “ฐานข้อมูลระบบดาวน์โหลดเอกสารวิชาการ รปค.51”',
    ],
  },
  {
    step: 2,
    title: 'เปิดหน้าต่าง Google Apps Script',
    details: [
      'ในหน้า Google Sheets ที่เพิ่งสร้าง ให้คลิกเมนูด้านบน “ส่วนขยาย” (Extensions) → เลือก “Apps Script”',
      'ระบบจะเปิดแท็บใหม่เป็นหน้าแก้ไขโค้ด Apps Script ให้ตั้งชื่อโปรเจกต์ด้านบนซ้ายว่า “Academic Document Center RPK51”',
    ],
  },
  {
    step: 3,
    title: 'นำโค้ด Code.gs ไปวาง',
    details: [
      'ในเมนูด้านซ้ายมือของ Apps Script ให้คลิกไฟล์ “Code.gs” (มีอยู่แล้วเป็นค่าเริ่มต้น)',
      'ลบโค้ดเดิมทั้งหมดในไฟล์ Code.gs (กด Ctrl+A แล้วกด Delete)',
      'คัดลอกโค้ดทั้งหมดจากแท็บ “ซอร์สโค้ด Code.gs” ในหน้านี้ แล้ววางลงในไฟล์ Code.gs',
      'กดปุ่มรูปแผ่นดิสก์ “บันทึก” (Save) หรือกด Ctrl+S',
    ],
  },
  {
    step: 4,
    title: 'สร้างไฟล์ HTML ชื่อ index',
    details: [
      'ในแถบซ้ายมือหัวข้อ “ไฟล์” (Files) ให้คลิกปุ่มเครื่องหมายบวก “+” → เลือก “HTML”',
      'พิมพ์ชื่อไฟล์ว่า index (ตัวพิมพ์เล็กทั้งหมด ไม่ต้องพิมพ์ .html ซ้ำ) แล้วกด Enter',
      'จะได้ไฟล์ชื่อ index.html ปรากฏในรายการด้านซ้าย',
    ],
  },
  {
    step: 5,
    title: 'นำโค้ด index.html ไปวาง',
    details: [
      'คลิกไฟล์ index.html ที่เพิ่งสร้าง ลบโค้ดเริ่มต้นทั้งหมดออก',
      'คัดลอกโค้ดทั้งหมดจากแท็บ “ซอร์สโค้ด index.html” ในหน้านี้ แล้ววางแทนที่',
      'กดปุ่ม “บันทึก” (Ctrl+S)',
    ],
  },
  {
    step: 6,
    title: 'ตรวจสอบโดเมนโรงเรียนและรหัสผ่านผู้ดูแลเริ่มต้น',
    details: [
      'กลับมาคลิกที่ไฟล์ Code.gs แล้วดูที่ส่วนบนสุดบริเวณ var APP_CONFIG = { ... }',
      'ตรวจสอบค่า SCHOOL_DOMAIN ให้ตรงกับโดเมน Google Workspace ของโรงเรียน (เช่น rpk51.ac.th)',
      'กำหนดรหัสผ่านผู้ดูแลเริ่มต้นใน DEFAULT_ADMIN_PASSCODE (แนะนำให้เปลี่ยนรหัสผ่านใหม่ผ่านปุ่ม “เปลี่ยนรหัสผ่าน” ในหน้าจัดการเอกสารทันทีหลังติดตั้งเสร็จ)',
      'กดปุ่ม “บันทึก” (Ctrl+S)',
    ],
    tip: 'จุดตั้งค่าที่ผู้ติดตั้งต้องตรวจสอบรวมไว้ใน APP_CONFIG ด้านบนสุดของไฟล์ Code.gs เพียงจุดเดียว และรหัสผ่านจะถูกจัดเก็บแบบเข้ารหัส Salted SHA-256 ใน Script Properties',
  },
  {
    step: 7,
    title: 'เรียกใช้ฟังก์ชัน setupSystem เพื่อสร้างฐานข้อมูลและโฟลเดอร์อัตโนมัติ',
    details: [
      'ในแถบเครื่องมือด้านบนของหน้า Code.gs คลิกช่องเลือกฟังก์ชัน (Dropdown ที่ปกติแสดงว่า doGet) แล้วเปลี่ยนเป็น setupSystem',
      'กดปุ่ม “เรียกใช้” (Run)',
      'ฟังก์ชันนี้จะสร้างชีต DOCUMENTS, CATEGORIES, SETTINGS พร้อมหัวตาราง, หมวดหมู่เริ่มต้น 16 หมวด และโฟลเดอร์ Google Drive ส่วนตัวโดยอัตโนมัติ',
    ],
    tip: 'สามารถกดเรียกใช้ซ้ำได้โดยปลอดภัย ไม่ลบข้อมูลเดิม และไม่สร้างโฟลเดอร์หรือหมวดหมู่ซ้ำ',
  },
  {
    step: 8,
    title: 'อนุญาตสิทธิ์การเข้าถึง Google Sheets และ Google Drive',
    details: [
      'ในการกด Run ครั้งแรก ระบบจะแสดงหน้าต่าง “ต้องมีการให้สิทธิ์” (Authorization required) ให้กด “ตรวจสอบสิทธิ์” (Review permissions)',
      'เลือกบัญชี Google Workspace ของโรงเรียนที่ใช้ติดตั้งระบบ',
      'หากขึ้นหน้า “Google ไม่ได้ยืนยันแอปนี้” ให้กด “ขั้นสูง” (Advanced) → “ไปที่ Academic Document Center RPK51 (ไม่ปลอดภัย)” → กด “อนุญาต” (Allow)',
      'รอจนบันทึกการทำงานด้านล่างแสดงข้อความ “ติดตั้งระบบดาวน์โหลดเอกสารวิชาการสำเร็จ”',
    ],
  },
  {
    step: 9,
    title: 'ตั้งค่า Deploy → New deployment → Web app',
    details: [
      'คลิกปุ่มสีน้ำเงินด้านขวาบน “ทำให้ใช้งานได้” (Deploy) → เลือก “การทำให้ใช้งานได้รายการใหม่” (New deployment)',
      'คลิกไอคอนฟันเฟืองข้างคำว่า “เลือกประเภท” (Select type) → เลือก “เว็บแอป” (Web app)',
      'พิมพ์คำอธิบาย (Description) เช่น “เวอร์ชัน 1.0 เปิดใช้งานจริง”',
    ],
  },
  {
    step: 10,
    title: 'กำหนด Execute as และ Who has access ให้เหมาะสมกับโรงเรียน',
    details: [
      'ช่อง “ดำเนินการในฐานะ” (Execute as): เลือก “ฉัน (อีเมลเจ้าของระบบ)” เพื่อให้เว็บแอปสามารถอ่าน/เขียน Google Sheets และจัดการโฟลเดอร์ Google Drive กลางได้โดยไม่ต้องเปิดสิทธิ์แก้ไขชีตให้ครูทุกคน',
      'ช่อง “ผู้ที่มีสิทธิ์เข้าถึง” (Who has access): เลือก “ทุกคนใน [ชื่อองค์กร/โรงเรียน]” (Anyone within your organization) เพื่อให้ครูและบุคลากรเข้าถึงได้อย่างปลอดภัยภายในโรงเรียน',
      'การทำงานของโหมดผู้ดูแลระบบ: หน้าแรกจะแสดงเฉพาะ “คลังเอกสาร” และปุ่ม “ผู้ดูแลระบบ” มุมขวาบน ผู้ดูแลต้องกรอกรหัสผ่านเพื่อรับ Session Token จากฝั่ง Backend ก่อนจึงจะเข้าถึงหน้า “จัดการเอกสาร” ได้',
    ],
  },
  {
    step: 11,
    title: 'คัดลอก URL ที่ลงท้ายด้วย /exec',
    details: [
      'กดปุ่ม “ทำให้ใช้งานได้” (Deploy)',
      'คัดลอกลิงก์ในช่อง “เว็บแอป URL” ที่ลงท้ายด้วย /exec เก็บไว้สำหรับแจกจ่ายให้ครูและบุคลากร',
    ],
  },
  {
    step: 12,
    title: 'ทดสอบมุมมองครูทั่วไปและทดสอบปลดล็อกโหมดผู้ดูแลระบบ',
    details: [
      'เปิด URL ที่ลงท้ายด้วย /exec → หน้าแรกต้องแสดงเฉพาะ “คลังเอกสาร” พร้อมปุ่ม “ผู้ดูแลระบบ” มุมขวาบน และไม่แสดงเอกสารฉบับร่าง',
      'กดปุ่ม “ผู้ดูแลระบบ” ลองกรอกรหัสผิดเพื่อตรวจว่าระบบปฏิเสธอย่างถูกต้อง จากนั้นกรอกรหัสผู้ดูแลเพื่อปลดล็อกเมนู “จัดการเอกสาร”',
      'เข้าไปที่ปุ่ม “เปลี่ยนรหัสผ่าน” ในหน้าจัดการเอกสารเพื่อตั้งรหัสผ่านใหม่ที่ปลอดภัยก่อนใช้งานจริง',
    ],
  },
  {
    step: 13,
    title: 'เพิ่มเอกสารรายการแรก',
    details: [
      'เข้าสู่เมนู “จัดการเอกสาร” ด้วยบัญชี Admin → กด “เพิ่มเอกสาร”',
      'กรอกชื่อเอกสาร เลือกหมวดหมู่ เลือกปีการศึกษา อัปโหลดไฟล์ PDF ตัวอย่าง และเลือกสถานะ “ฉบับร่าง” แล้วกดบันทึก',
      'ตรวจสอบว่าเอกสารฉบับร่างไม่แสดงในหน้า “คลังเอกสาร” จากนั้นกดปุ่ม “เผยแพร่” เพื่อยืนยันว่าไฟล์ถูกปรับสิทธิ์เป็นอ่านภายในโรงเรียนและแสดงในหน้าคลังเอกสารทันที',
    ],
  },
  {
    step: 14,
    title: 'ทดสอบเปิดดูและดาวน์โหลดจากมือถือและแท็บเล็ต',
    details: [
      'ส่ง URL (/exec) ไปเปิดบนโทรศัพท์มือถือ (iOS Safari / Android Chrome) และแท็บเล็ตด้วยบัญชีครูทั่วไป',
      'ตรวจสอบว่าหน้าจอมือถือแสดงเอกสารเป็น Card 1 คอลัมน์ แท็บเล็ตเป็น 2 คอลัมน์ ไม่มีแถบเลื่อนแนวนอน และกด “เปิดดู” / “ดาวน์โหลด” ได้โดยไม่ขึ้นหน้าขอสิทธิ์ Google Drive',
    ],
  },
  {
    step: 15,
    title: 'นำ URL ไปใช้งานจริงหรือใส่ในเว็บไซต์กลุ่มบริหารงานวิชาการ',
    details: [
      'นำ URL ที่ลงท้ายด้วย /exec ไปวางเป็นลิงก์ปุ่มบนเว็บไซต์โรงเรียน หน้า Google Sites หรือกลุ่มไลน์ครู',
      'แนะนำให้เปิดเป็นแท็บใหม่ (ลิงก์ตรง) เพื่อความเสถียรสูงสุดบนมือถือ หากต้องการฝังเป็น Iframe ใน Google Sites ให้เปิดใช้งานบรรทัด setXFrameOptionsMode(ALLOWALL) ในฟังก์ชัน doGet() แล้ว Deploy เวอร์ชันใหม่',
    ],
  },
];

export const MAINTENANCE_TOPICS: MaintenanceTopic[] = [
  {
    title: 'วิธีเปลี่ยนรหัสผ่านผู้ดูแลระบบ หรือรีเซ็ตกรณีลืมรหัสผ่าน',
    steps: [
      'กรณีเปลี่ยนรหัสผ่านปกติ: เข้าสู่ระบบผู้ดูแล → ไปที่หน้า “จัดการเอกสาร” → กดปุ่ม “เปลี่ยนรหัสผ่าน” แล้วระบุรหัสเดิมและรหัสใหม่ (ตั้งแต่ 6 ตัวอักษรขึ้นไป) ระบบจะยกเลิกเซสชันเดิมทุกอุปกรณ์ทันที',
      'กรณีลืมรหัสผ่านผู้ดูแล: เปิด Apps Script → เลือกฟังก์ชัน resetAdminPasscodeToDefault_ จากแถบด้านบนแล้วกด Run เพื่อรีเซ็ตกลับเป็นรหัสผ่านเริ่มต้นใน APP_CONFIG และรีบเข้าเว็บไปเปลี่ยนรหัสใหม่ทันที',
    ],
  },
  {
    title: 'วิธีแก้ไขชื่อโรงเรียน หน่วยงาน โลโก้ และขนาดไฟล์สูงสุด',
    steps: [
      'เปิดไฟล์ Google Sheets ฐานข้อมูล → คลิกชีต SETTINGS',
      'แก้ไขคอลัมน์ B (value) ของแถว systemName, schoolName, departmentName, logoUrl (ต้องเป็นลิงก์ HTTPS) หรือ maxFileSizeMb ได้ทันทีโดยไม่ต้องแก้โค้ด',
    ],
  },
  {
    title: 'วิธีแก้ไขหมวดหมู่เอกสาร',
    steps: [
      'ผู้ดูแลระบบเข้าเมนู “จัดการเอกสาร” → กดปุ่ม “จัดการหมวดหมู่”',
      'สามารถเพิ่ม แก้ไขชื่อ หรือปิดการใช้งานหมวดหมู่ได้โดยไม่ทำให้เอกสารเดิมที่ผูกกับหมวดหมู่นั้นสูญหาย',
    ],
  },
  {
    title: 'วิธีสำรองข้อมูล (Google Sheets + Google Drive)',
    steps: [
      'การกด Export CSV / JSON ในหน้าจัดการเอกสาร เป็นการส่งออกเฉพาะข้อมูลรายการเอกสาร (Metadata) ไม่ใช่ไฟล์แนบจริง',
      'สำหรับสำรองฐานข้อมูลเต็ม: เปิดไฟล์ Google Sheets → เมนู “ไฟล์” (File) → “ทำสำเนา” (Make a copy) หรือดาวน์โหลดเป็น .xlsx เก็บไว้เดือนละ 1 ครั้ง',
      'สำหรับสำรองไฟล์แนบทั้งหมด: เข้า Google Drive → คลิกขวาที่โฟลเดอร์ Academic_Document_Center_RPK51 → เลือก “ดาวน์โหลด” (Download) เพื่อบีบอัดเป็นไฟล์ ZIP เก็บไว้ในสื่อสำรองของโรงเรียน',
    ],
  },
  {
    title: 'วิธีอัปเดตเว็บไซต์โดยรักษา URL เดิม',
    steps: [
      'หลังแก้ไขโค้ดใน Code.gs หรือ index.html และกดบันทึกแล้ว ห้ามกด New deployment (เพราะจะได้ URL ใหม่)',
      'ให้คลิก “ทำให้ใช้งานได้” (Deploy) → เลือก “จัดการการทำให้ใช้งานได้” (Manage deployments)',
      'คลิกไอคอนรูปดินสอ (แก้ไข) ด้านขวาบน → ช่องเวอร์ชันเลือก “เวอร์ชันใหม่” (New version) → พิมพ์หมายเหตุการปรับปรุง → กด “ทำให้ใช้งานได้” (Deploy) เพื่ออัปเดตโค้ดโดยยังคงใช้ URL เดิมได้ทันที',
    ],
  },
];

export const TROUBLESHOOTING_ITEMS: TroubleshootingItem[] = [
  {
    problem: 'เข้าสู่ระบบผู้ดูแลไม่ได้ กรอกรหัสผ่านแล้วแจ้งว่าไม่ถูกต้องหรือถูกจำกัดการเข้าสู่ระบบชั่วคราว',
    cause: 'พิมพ์รหัสผ่านผิด หรือกรอกผิดติดต่อกันเกิน 10 ครั้งภายใน 5 นาทีทำให้ระบบป้องกันการสุ่มรหัสผ่านล็อกชั่วคราว หรือมีการเปลี่ยนรหัสผ่านใหม่โดยผู้ดูแลท่านอื่น',
    solution: [
      'รอประมาณ 5 นาทีแล้วกรอกรหัสผ่านที่ถูกต้องอีกครั้ง',
      'หากลืมรหัสผ่าน ให้เจ้าของโปรเจกต์ Apps Script เปิดไฟล์ Code.gs แล้วกด Run ฟังก์ชัน resetAdminPasscodeToDefault_ เพื่อรีเซ็ตรหัสผ่านกลับเป็นค่าเริ่มต้น',
      'ตรวจสอบว่าได้กด Run ฟังก์ชัน setupSystem อย่างน้อย 1 ครั้งหลังติดตั้งเพื่อให้ Script Properties สร้างค่าแฮชรหัสผ่านเรียบร้อย',
    ],
  },
  {
    problem: 'ครูกดเปิดดูหรือดาวน์โหลดไฟล์แล้ว Google Drive แสดงข้อความ “คุณต้องมีสิทธิ์เข้าถึง” (Request access)',
    cause: 'ไฟล์ยังอยู่ในสถานะฉบับร่าง, เป็นลิงก์ภายนอกที่เจ้าของเดิมไม่ได้แชร์ หรือบัญชีครูที่เปิดไฟล์ไม่ได้ลงชื่อเข้าใช้ด้วยบัญชีโดเมนโรงเรียน',
    solution: [
      'ตรวจสอบในหน้า “จัดการเอกสาร” ว่าเอกสารถูกเปลี่ยนสถานะเป็น “เผยแพร่” แล้ว',
      'หากเป็นไฟล์ที่แนบแบบ “ลิงก์ภายนอก” ให้เจ้าของไฟล์ตั้งค่าแชร์ไฟล์ต้นทางเป็น “ทุกคนในโรงเรียนที่มีลิงก์สามารถดูได้”',
      'ให้ครูตรวจสอบบัญชี Google มุมขวาบนของหน้า Drive ว่าตรงกับอีเมลโรงเรียน (เช่น @rpk51.ac.th) ไม่ใช่ @gmail.com ส่วนตัว',
    ],
  },
  {
    problem: 'บันทึกข้อมูลแล้วไม่ลง Google Sheets หรือแสดงข้อผิดพลาดไม่สามารถเผยแพร่ได้',
    cause: 'ยังไม่ได้เรียกใช้ setupSystem, บัญชีผู้ติดตั้งเป็น Gmail ส่วนตัวที่ไม่รองรับ DOMAIN_WITH_LINK หรือขนาดไฟล์เกิน 10 MB',
    solution: [
      'ตรวจสอบใน Apps Script → Execution logs ว่า setupSystem รันผ่านสมบูรณ์และมีค่า ADC_SPREADSHEET_ID กับ ADC_DRIVE_FOLDER_ID ใน Project Settings → Script Properties',
      'ยืนยันว่าบัญชีผู้ติดตั้งเป็นบัญชี Google Workspace ของโรงเรียนเพื่อให้ใช้สิทธิ์ DOMAIN_WITH_LINK ได้',
      'ตรวจสอบขนาดไฟล์อัปโหลดไม่ให้เกิน 10 MB หากไฟล์ใหญ่กว่านั้นแนะนำให้อัปโหลดขึ้น Drive ก่อนแล้วนำลิงก์ HTTPS มาแนบ',
    ],
  },
  {
    problem: 'เว็บไซต์แสดงข้อมูลเก่าหรือไม่ตรงกับที่แก้ไขใน Google Sheets',
    cause: 'ผู้ใช้เปิดแท็บค้างไว้นาน หรือเพิ่งแก้โค้ดแต่ยังไม่ได้สร้าง New version ใน Manage deployments',
    solution: [
      'กดปุ่ม “รีเฟรชข้อมูล” ในหน้าเว็บเพื่อดึงข้อมูลล่าสุดจาก Google Sheets โดยตรง',
      'หากเพิ่งแก้ไขโค้ด ต้องกด Deploy → Manage deployments → Edit → New version ทุกครั้ง (การกด Save อย่างเดียวจะไม่อัปเดต URL /exec)',
    ],
  },
  {
    problem: 'หน้าเว็บไม่ Responsive หรือตัวหนังสือเล็กมากบนมือถือ',
    cause: 'ขาดคำสั่ง addMetaTag ในฟังก์ชัน doGet() ของไฟล์ Code.gs หรือฝังเว็บใน Iframe ที่กำหนดความกว้างคงที่',
    solution: [
      'ตรวจสอบว่าในฟังก์ชัน doGet() มีบรรทัด .addMetaTag(\'viewport\', \'width=device-width, initial-scale=1\') ครบถ้วน',
      'ทดสอบเปิด URL ที่ลงท้ายด้วย /exec โดยตรงบนมือถือก่อน หากฝังในเว็บไซต์โรงเรียนให้ตั้งค่าความกว้าง Iframe เป็น 100%',
    ],
  },
];

export const ACCEPTANCE_CHECKLIST: AcceptanceItem[] = [
  { id: 't01', label: 'เปิดเว็บไซต์ผ่านคอมพิวเตอร์ได้ (1024px / 1440px / 1920px)', category: 'responsive', verificationStatus: 'code-and-preview-verified', note: 'ตรวจสอบการจัดวางตาราง Desktop บนเบราว์เซอร์จริงแล้ว' },
  { id: 't02', label: 'เปิดเว็บไซต์ผ่านแท็บเล็ตได้ (768px แสดง Card 2 คอลัมน์)', category: 'responsive', verificationStatus: 'code-and-preview-verified', note: 'ตรวจสอบ Grid row-cols-md-2 แล้ว แนะนำทดสอบบน iPad/Tablet จริงหลัง Deploy' },
  { id: 't03', label: 'เปิดเว็บไซต์ผ่านมือถือได้ (375px / 390px / 430px แสดง Card 1 คอลัมน์)', category: 'responsive', verificationStatus: 'code-and-preview-verified', note: 'ตรวจสอบการพับเมนูและ Card 1 คอลัมน์บน 390px แล้ว' },
  { id: 't04', label: 'หน้าจอขนาด 320px ไม่มีองค์ประกอบล้น', category: 'responsive', verificationStatus: 'code-and-preview-verified', note: 'ตรวจสอบที่ความกว้าง 320px ไม่มีข้อความหรือปุ่มล้นกรอบ' },
  { id: 't05', label: 'ไม่มี Horizontal Scroll ทั้งหน้าเว็บไซต์', category: 'responsive', verificationStatus: 'code-and-preview-verified', note: 'ตรวจสอบ scrollWidth <= innerWidth ทั้ง Desktop และ Mobile แล้ว' },
  { id: 't06', label: 'เพิ่มเอกสารได้ (กรอก 6 ฟิลด์หลัก ค่าเริ่มต้นเป็นฉบับร่าง)', category: 'crud', verificationStatus: 'code-and-preview-verified', note: 'ทดสอบผ่าน Unit Test และ Live Preview แล้ว ให้ทดสอบซ้ำบน GAS จริงหลัง Deploy' },
  { id: 't07', label: 'แก้ไขข้อมูลเอกสารได้', category: 'crud', verificationStatus: 'code-and-preview-verified', note: 'ทดสอบแก้ไขชื่อ หมวดหมู่ และสถานะผ่านแล้ว' },
  { id: 't08', label: 'ลบ (Soft Delete) และกู้คืนข้อมูลกลับมาเป็นฉบับร่างได้', category: 'crud', verificationStatus: 'code-and-preview-verified', note: 'ทดสอบ Modal ยืนยันการลบและการกู้คืนเป็น DRAFT ผ่านแล้ว' },
  { id: 't09', label: 'อัปโหลดไฟล์จริงลง Google Drive ได้ (PDF/Office/ZIP/JPG/PNG <= 10MB)', category: 'crud', verificationStatus: 'requires-real-gas-test', note: 'ตรวจสอบโค้ด uploadFileToDrive_ และ validation แล้ว — ต้องทดสอบอัปโหลดจริงบน Google Workspace' },
  { id: 't10', label: 'ดาวน์โหลดไฟล์ผ่านบัญชีครูทั่วไปได้โดยไม่ติดหน้าขอสิทธิ์', category: 'security', verificationStatus: 'requires-real-gas-test', note: 'ตรวจสอบโค้ด DOMAIN_WITH_LINK แล้ว — ต้องทดสอบเปิดไฟล์ด้วยบัญชีครูจริงในโรงเรียน' },
  { id: 't11', label: 'ค้นหาเอกสารและกรองตามหมวดหมู่/ปีการศึกษาได้', category: 'crud', verificationStatus: 'code-and-preview-verified', note: 'ทดสอบค้นหา กรอง และปุ่มล้างตัวกรองในเบราว์เซอร์จริงแล้ว' },
  { id: 't12', label: 'เอกสารฉบับร่างไม่ปรากฏในคลังเอกสาร', category: 'security', verificationStatus: 'code-and-preview-verified', note: 'ตรวจสอบทั้ง Unit Test และ Live Preview แล้ว' },
  { id: 't13', label: 'ผู้ใช้ทั่วไปไม่สามารถเข้าถึงข้อมูลฉบับร่างผ่าน Backend ได้', category: 'security', verificationStatus: 'code-and-preview-verified', note: 'getPublicInitialData คัดกรองเฉพาะ status === PUBLISHED && !isDeleted ฝั่ง Backend' },
  { id: 't14', label: 'ผู้ไม่มีสิทธิ์ไม่สามารถเรียกฟังก์ชันจัดการข้อมูลได้หากไม่มี Admin Token ที่ถูกต้อง', category: 'security', verificationStatus: 'code-and-preview-verified', note: 'ทุกฟังก์ชัน Admin เรียก requireAdminToken_() ฝั่ง Backend และปฏิเสธทันทีเมื่อไม่มี Token' },
  { id: 't15', label: 'หน้าแรกก่อนปลดล็อกแสดงเฉพาะคลังเอกสาร และสามารถเปลี่ยนรหัสผ่านผู้ดูแลได้จริง', category: 'security', verificationStatus: 'code-and-preview-verified', note: 'ตรวจสอบการล็อกเครื่องมือตั้งค่า การกรอกรหัสผิด การเปลี่ยนรหัสผ่าน และการยกเลิก Token เดิมใน Unit Test และเบราว์เซอร์จริงแล้ว' },
  { id: 't16', label: 'เพิ่มข้อมูลจาก Chrome แล้วเปิดดูผ่าน Safari ได้', category: 'persistence', verificationStatus: 'requires-real-gas-test', note: 'โค้ดอ่าน/เขียนตรงที่ Google Sheets กลาง — ต้องทดสอบข้ามเบราว์เซอร์จริงหลัง Deploy' },
  { id: 't17', label: 'เพิ่มข้อมูลจากคอมพิวเตอร์แล้วเปิดดูผ่านมือถือได้', category: 'persistence', verificationStatus: 'requires-real-gas-test', note: 'ต้องทดสอบข้ามอุปกรณ์จริงบน URL /exec ของโรงเรียน' },
  { id: 't18', label: 'ปิดเว็บไซต์แล้วเปิดใหม่ข้อมูลไม่หาย', category: 'persistence', verificationStatus: 'requires-real-gas-test', note: 'index.html ไม่มี LocalStorage และดึงข้อมูลจาก Google Sheets ทุกครั้งที่โหลด — ทดสอบจริงหลัง Deploy' },
  { id: 't19', label: 'Refresh เว็บไซต์แล้วข้อมูลไม่หาย', category: 'persistence', verificationStatus: 'requires-real-gas-test', note: 'ต้องทดสอบ Refresh จริงบน Google Apps Script + Google Sheets' },
  { id: 't20', label: 'เปลี่ยนเบราว์เซอร์แล้วข้อมูลไม่หาย', category: 'persistence', verificationStatus: 'requires-real-gas-test', note: 'ต้องทดสอบข้าม Chrome / Safari / Edge / Firefox หลัง Deploy' },
  { id: 't21', label: 'กดบันทึกซ้ำแล้วไม่เกิดข้อมูลซ้ำ (ปิดปุ่ม + Request ID)', category: 'persistence', verificationStatus: 'code-and-preview-verified', note: 'ตรวจสอบ Request ID deduplication และปุ่ม disabled ใน Unit Test และโค้ดแล้ว' },
  { id: 't22', label: 'แก้ไขข้อมูลโดยไม่เปลี่ยนไฟล์เดิมได้', category: 'crud', verificationStatus: 'code-and-preview-verified', note: 'ทดสอบแก้ไขเอกสารโดยเว้นช่องอัปโหลดว่างแล้วระบบคงไฟล์เดิมไว้' },
  { id: 't23', label: 'Export CSV แล้วภาษาไทยไม่เพี้ยน (UTF-8 BOM + ป้องกัน Formula Injection)', category: 'export', verificationStatus: 'code-and-preview-verified', note: 'ตรวจสอบ UTF-8 BOM และการ escape สูตรใน Unit Test แล้ว แนะนำเปิดดูด้วย Excel จริงหลัง Deploy' },
  { id: 't24', label: 'Export JSON ได้โดยไม่เปิดเผยข้อมูลลับ (ไม่มีรหัสผ่านหรือ Hash หลุดออก)', category: 'export', verificationStatus: 'code-and-preview-verified', note: 'ตรวจสอบโครงสร้าง JSON และยืนยันว่าไม่มีรหัสผ่าน Hash หรือ Script Properties หลุดออก' },
  { id: 't25', label: 'เรียกใช้ฟังก์ชัน setupSystem ซ้ำแล้วข้อมูลเดิมและรหัสผ่านที่เปลี่ยนไว้ไม่หาย', category: 'persistence', verificationStatus: 'requires-real-gas-test', note: 'โค้ดตรวจสอบชีต/หมวดหมู่/โฟลเดอร์และรหัสผ่านเดิมก่อนสร้าง — ให้ผู้ติดตั้งกด Run ซ้ำเพื่อยืนยันบน GAS จริง' },
  { id: 't26', label: 'ทุกปุ่มและทุกเมนูสามารถทำงานได้จริง ไม่มีปุ่มหลอก', category: 'crud', verificationStatus: 'code-and-preview-verified', note: 'ตรวจสอบการผูก event handler ครบทุกปุ่มทั้ง 2 เมนูหลักและ 5 Modal แล้ว' },
];
