import { useState } from 'react';
import { AlertCircle, Check, Copy, Download, FileCode2, Globe } from 'lucide-react';
import { buildNetlifyStandaloneHtml, validateGasWebAppUrl } from '../lib/netlifyExport';

interface CodeViewerPaneProps {
  fileName: string;
  subtitle: string;
  code: string;
  mimeType: string;
  enableNetlifyBuilder?: boolean;
}

export function CodeViewerPane({
  fileName,
  subtitle,
  code,
  mimeType,
  enableNetlifyBuilder = false,
}: CodeViewerPaneProps) {
  const [copied, setCopied] = useState(false);
  const [gasUrlInput, setGasUrlInput] = useState('');
  const [netlifyError, setNetlifyError] = useState('');
  const [netlifyStatus, setNetlifyStatus] = useState('');
  const [netlifyCopied, setNetlifyCopied] = useState(false);
  const lineCount = code.split('\n').length;

  async function copyText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      return true;
    }
  }

  function downloadFile(content: string, downloadName: string, type: string) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = downloadName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleCopy() {
    await copyText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  function handleDownload() {
    downloadFile(code, fileName, mimeType);
  }

  function handleDownloadNetlify() {
    setNetlifyError('');
    setNetlifyStatus('');
    const built = buildNetlifyStandaloneHtml(code, gasUrlInput);
    if (!built.ok || !built.html) {
      setNetlifyError(built.error || 'ไม่สามารถสร้างไฟล์สำหรับ Netlify ได้');
      return;
    }
    downloadFile(built.html, 'index.html', 'text/html;charset=utf-8;');
    setNetlifyStatus('ดาวน์โหลดไฟล์ index.html พร้อมเชื่อมฐานข้อมูล Google Sheets แล้ว นำไปใส่โฟลเดอร์แล้วลากวางบน Netlify Drop ได้ทันที');
  }

  async function handleCopyNetlify() {
    setNetlifyError('');
    setNetlifyStatus('');
    const built = buildNetlifyStandaloneHtml(code, gasUrlInput);
    if (!built.ok || !built.html) {
      setNetlifyError(built.error || 'ไม่สามารถสร้างโค้ดสำหรับ Netlify ได้');
      return;
    }
    await copyText(built.html);
    setNetlifyCopied(true);
    setNetlifyStatus('คัดลอกโค้ด index.html ที่ฝังลิงก์ API เรียบร้อยแล้ว');
    setTimeout(() => setNetlifyCopied(false), 2500);
  }

  const liveCheck = gasUrlInput.trim() ? validateGasWebAppUrl(gasUrlInput) : null;

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-5 space-y-4">
      {enableNetlifyBuilder && (
        <section
          aria-label="ตัวช่วยสร้างไฟล์สำหรับอัปโหลดขึ้น Netlify"
          className="bg-white border border-[#DDD6FE] rounded-xl p-4 sm:p-5 shadow-xs"
        >
          <div className="flex items-start gap-3 mb-3">
            <div className="w-10 h-10 rounded-lg bg-[#F3EFFE] text-[#5B21B6] flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                สร้างไฟล์ index.html พร้อมอัปขึ้น Netlify (หน้าเว็บอิสระ · ไม่มีแถบ Google)
              </h2>
              <p className="text-xs sm:text-[13px] text-slate-600 mt-0.5 leading-relaxed">
                วางลิงก์เว็บแอปจาก Google Apps Script (ที่ลงท้ายด้วย <code className="px-1 py-0.5 rounded bg-slate-100 text-slate-800">/exec</code>) แล้วกดดาวน์โหลด ระบบจะฝังลิงก์ API เชื่อมต่อ Google Sheets + Google Drive ให้โดยอัตโนมัติ
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <label htmlFor="netlifyGasUrlInput" className="block text-xs font-semibold text-slate-700 mb-1">
                Google Apps Script Web App URL (ลงท้ายด้วย /exec)
              </label>
              <input
                id="netlifyGasUrlInput"
                type="url"
                value={gasUrlInput}
                onChange={(e) => {
                  setGasUrlInput(e.target.value);
                  setNetlifyError('');
                  setNetlifyStatus('');
                }}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/25 focus:border-[#5B21B6]"
              />
              {liveCheck && !liveCheck.valid && !netlifyError && (
                <p className="text-xs text-amber-700 mt-1 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{liveCheck.error}</span>
                </p>
              )}
              {netlifyError && (
                <p id="netlifyBuilderError" role="alert" className="text-xs text-rose-700 font-medium mt-1 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{netlifyError}</span>
                </p>
              )}
              {netlifyStatus && (
                <p id="netlifyBuilderSuccess" role="status" className="text-xs text-emerald-700 font-medium mt-1 flex items-start gap-1.5">
                  <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{netlifyStatus}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                id="downloadNetlifyHtmlBtn"
                type="button"
                onClick={handleDownloadNetlify}
                className="min-h-[42px] px-3.5 py-2 rounded-lg bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors max-w-full"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>ดาวน์โหลด index.html สำหรับ Netlify</span>
              </button>
              <button
                id="copyNetlifyHtmlBtn"
                type="button"
                onClick={handleCopyNetlify}
                className="min-h-[42px] px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors max-w-full"
              >
                {netlifyCopied ? <Check className="w-4 h-4 shrink-0 text-emerald-600" /> : <Copy className="w-4 h-4 shrink-0" />}
                <span>{netlifyCopied ? 'คัดลอกโค้ด Netlify แล้ว' : 'คัดลอกโค้ดสำหรับ Netlify'}</span>
              </button>
            </div>

            <ol className="text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg px-3.5 py-2.5 space-y-1 list-decimal list-inside leading-relaxed">
              <li>อัปเดตไฟล์ <strong className="text-slate-800">Code.gs</strong> เวอร์ชันล่าสุดใน Apps Script แล้วกด <strong className="text-slate-800">Deploy → จัดการการทำให้ใช้งานได้ → แก้ไข (✏️) → เวอร์ชันใหม่</strong> โดยตั้งสิทธิ์เป็น <strong className="text-slate-800">ทุกคน (Anyone)</strong></li>
              <li>วางลิงก์ <code className="px-1 rounded bg-white border border-slate-200">/exec</code> ด้านบน แล้วกดดาวน์โหลดไฟล์ <strong className="text-slate-800">index.html</strong></li>
              <li>นำไฟล์ <strong className="text-slate-800">index.html</strong> ใส่ไว้ในโฟลเดอร์เปล่า 1 โฟลเดอร์ แล้วลากโฟลเดอร์วางที่ <strong className="text-slate-800">app.netlify.com/drop</strong> (หรือเชื่อมต่อผ่าน GitHub / Custom Domain ได้ทันที)</li>
            </ol>
          </div>
        </section>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#F3EFFE] text-[#5B21B6] flex items-center justify-center shrink-0">
              <FileCode2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">{fileName}</h2>
              <p className="text-xs text-slate-500">
                {subtitle} · <span className="tabular-nums">{lineCount.toLocaleString('th-TH')} บรรทัด</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[40px] px-3 sm:px-3.5 py-2 rounded-lg bg-[#5B21B6] hover:bg-[#4C1D95] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap max-w-full"
            >
              {copied ? <Check className="w-4 h-4 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
              <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอกโค้ดทั้งหมด'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="min-h-[40px] px-3 sm:px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap max-w-full"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>ดาวน์โหลด {fileName}</span>
            </button>
          </div>
        </div>

        <div className="bg-[#161523] text-slate-100 overflow-x-auto max-h-[calc(100vh-200px)]">
          <pre className="p-4 sm:p-5 text-xs sm:text-[13px] leading-relaxed font-mono m-0">
            <code>{code}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}

