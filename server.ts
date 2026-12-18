import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { AcademicDocumentBackendEngine } from './src/lib/gasLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));
  app.use(express.text({ type: 'text/plain', limit: '16mb' }));

  const engine = new AcademicDocumentBackendEngine({
    initialAdminUsername: process.env.ADMIN_USERNAME || 'admin2',
    initialPasscode: process.env.ADMIN_PASSCODE || '212224236',
    initialStaffUsername: process.env.STAFF_USERNAME || 'staff1',
    initialStaffPasscode: process.env.STAFF_PASSCODE || '223344',
    seedPreviewData: true,
  });

  app.get('/api/admin/sources', (req, res) => {
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!engine.verifyAdminToken(token)) {
      res.status(401).json({ ok: false, error: 'กรุณาเข้าสู่ระบบผู้ดูแลระบบ (Admin) ก่อนเข้าถึงซอร์สโค้ดติดตั้ง' });
      return;
    }
    try {
      const codeGs = fs.readFileSync(path.resolve(__dirname, 'gas', 'Code.gs'), 'utf8');
      const indexHtml = fs.readFileSync(path.resolve(__dirname, 'gas', 'index.html'), 'utf8');
      res.json({ ok: true, codeGs, indexHtml });
    } catch {
      res.status(500).json({ ok: false, error: 'ไม่สามารถอ่านไฟล์ซอร์สโค้ดติดตั้งได้' });
    }
  });

  app.post('/api/gas', (req, res) => {
    let rawBody: unknown = req.body;
    if (typeof rawBody === 'string') {
      try {
        rawBody = JSON.parse(rawBody);
      } catch {
        res.status(400).json({ ok: false, error: 'รูปแบบข้อมูล JSON ไม่ถูกต้อง' });
        return;
      }
    }
    const body = rawBody as { fnName?: unknown; args?: unknown };
    const fnName = typeof body?.fnName === 'string' ? body.fnName : '';
    const args = Array.isArray(body?.args) ? body.args : [];
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';

    const dispatchMap: Record<string, (...a: unknown[]) => unknown> = {
      getPublicInitialData: () => engine.getPublicInitialData(),
      recordDownloadClick: (docId) => engine.recordDownloadClick(String(docId ?? '')),
      loginAdmin: (passcode, role, usernameInput) =>
        engine.loginAdmin(
          String(passcode ?? ''),
          clientIp,
          (role === 'STAFF' ? 'STAFF' : 'ADMIN'),
          typeof usernameInput === 'string' ? usernameInput : '',
        ),
      logoutAdmin: (token) => engine.logoutAdmin(String(token ?? '')),
      verifyAdminToken: (token) => ({ success: true, valid: engine.verifyAdminToken(String(token ?? '')) }),
      changeAdminPasscode: (token, currentPass, newPass) =>
        engine.changeAdminPasscode(String(token ?? ''), String(currentPass ?? ''), String(newPass ?? '')),
      getStaffUsers: (token) => engine.getStaffUsers(String(token ?? '')),
      saveStaffUser: (token, payload) => engine.saveStaffUser(String(token ?? ''), (payload || {}) as never),
      toggleStaffUserStatus: (token, staffId, active) =>
        engine.toggleStaffUserStatus(String(token ?? ''), String(staffId ?? ''), Boolean(active)),
      deleteStaffUser: (token, staffId) => engine.deleteStaffUser(String(token ?? ''), String(staffId ?? '')),
      getAdminDashboardData: (token) => engine.getAdminDashboardData(String(token ?? '')),
      saveDocument: (token, payload) => engine.saveDocument(String(token ?? ''), (payload || {}) as never),
      bulkImportDocuments: (token, payload) =>
        engine.bulkImportDocuments(String(token ?? ''), (payload || {}) as never),
      toggleDocumentStatus: (token, docId, status) =>
        engine.toggleDocumentStatus(String(token ?? ''), String(docId ?? ''), status as 'DRAFT' | 'PUBLISHED'),
      softDeleteDocument: (token, docId) => engine.softDeleteDocument(String(token ?? ''), String(docId ?? '')),
      restoreDocument: (token, docId) => engine.restoreDocument(String(token ?? ''), String(docId ?? '')),
      saveCategory: (token, payload) =>
        engine.saveCategory(String(token ?? ''), (payload || { name: '' }) as { id?: string; name: string }),
      toggleCategoryStatus: (token, catId, active) =>
        engine.toggleCategoryStatus(String(token ?? ''), String(catId ?? ''), Boolean(active)),
      saveAcademicYear: (token, payload) =>
        engine.saveAcademicYear(String(token ?? ''), (payload || { year: '' }) as { year: string }),
      toggleAcademicYearStatus: (token, year, active) =>
        engine.toggleAcademicYearStatus(String(token ?? ''), String(year ?? ''), Boolean(active)),
      exportDocumentsCsv: (token) => engine.exportDocumentsCsv(String(token ?? '')),
      exportBackupJson: (token) => engine.exportBackupJson(String(token ?? '')),
    };

    const handler = dispatchMap[fnName];
    if (!handler) {
      res.status(400).json({ ok: false, error: `ไม่พบฟังก์ชัน Backend: ${fnName}` });
      return;
    }

    try {
      const result = handler(...args);
      res.json({ ok: true, result });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Academic Document Center server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
