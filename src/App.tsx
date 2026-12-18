import { useCallback, useEffect, useState } from 'react';
import { BookOpen, ClipboardCheck, Eye, FileCode2, LogOut, Menu, X } from 'lucide-react';
import { ChecklistPane } from './components/ChecklistPane';
import { CodeViewerPane } from './components/CodeViewerPane';
import { GuidePane } from './components/GuidePane';
import { LivePreviewPane } from './components/LivePreviewPane';

type StudioTab = 'preview' | 'code-gs' | 'index-html' | 'guide' | 'checklist';

export default function App() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminToken, setAdminToken] = useState('');
  const [activeTab, setActiveTab] = useState<StudioTab>('preview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutSignal, setLogoutSignal] = useState(0);
  const [sources, setSources] = useState<{ codeGs: string; indexHtml: string } | null>(null);
  const [sourcesError, setSourcesError] = useState('');

  const handleAdminStateChange = useCallback((nextIsAdmin: boolean, nextToken: string) => {
    setIsAdmin(nextIsAdmin);
    setAdminToken(nextIsAdmin ? nextToken : '');
    if (!nextIsAdmin) {
      setActiveTab('preview');
      setMobileMenuOpen(false);
      setSources(null);
      setSourcesError('');
    }
  }, []);

  useEffect(() => {
    if (!isAdmin || !adminToken) return;
    let cancelled = false;
    setSourcesError('');

    fetch('/api/admin/sources', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
      .then((res) => res.json())
      .then((data: { ok?: boolean; codeGs?: string; indexHtml?: string; error?: string }) => {
        if (cancelled) return;
        if (data.ok && typeof data.codeGs === 'string' && typeof data.indexHtml === 'string') {
          setSources({ codeGs: data.codeGs, indexHtml: data.indexHtml });
        } else {
          setSourcesError(data.error || 'ไม่สามารถโหลดไฟล์ซอร์สโค้ดได้');
        }
      })
      .catch(() => {
        if (!cancelled) setSourcesError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อโหลดไฟล์ซอร์สโค้ดได้');
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, adminToken]);

  function handleStudioLogout() {
    const tokenToRevoke = adminToken;
    setIsAdmin(false);
    setAdminToken('');
    setSources(null);
    setSourcesError('');
    setActiveTab('preview');
    setMobileMenuOpen(false);
    setLogoutSignal((n) => n + 1);

    if (tokenToRevoke) {
      void fetch('/api/gas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fnName: 'logoutAdmin', args: [tokenToRevoke] }),
      }).catch(() => {});
    }
  }

  const navItems: { id: StudioTab; label: string; icon: typeof Eye }[] = [
    { id: 'preview', label: 'ตัวอย่างระบบจริง', icon: Eye },
    { id: 'code-gs', label: 'Code.gs', icon: FileCode2 },
    { id: 'index-html', label: 'index.html', icon: FileCode2 },
    { id: 'guide', label: 'คู่มือติดตั้ง', icon: BookOpen },
    { id: 'checklist', label: 'เกณฑ์ตรวจรับ', icon: ClipboardCheck },
  ];

  function selectTab(tab: StudioTab) {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] text-[#1E1B2E]">
      {/* Admin-Only Studio Top Bar (Hidden completely from regular teachers/visitors) */}
      {isAdmin && (
        <header className="bg-[#1E1B2E] text-white h-[52px] px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-30 border-b border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => selectTab('preview')}
            className="text-sm sm:text-[15px] font-bold tracking-tight text-white whitespace-nowrap shrink-0 truncate max-w-[185px] sm:max-w-[230px] lg:max-w-none text-left"
          >
            โหมดผู้ดูแลระบบ · รปค.51
          </button>

          <nav className="hidden lg:flex items-center gap-1 min-w-0" aria-label="เครื่องมือผู้ดูแลระบบและไฟล์ติดตั้ง">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`px-2.5 xl:px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#6D28D9] text-white'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleStudioLogout}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/20 text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>ออกจากโหมดผู้ดูแล</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden w-10 h-10 rounded-lg inline-flex items-center justify-center text-slate-200 hover:bg-white/10 shrink-0"
              aria-label="เปิดเมนูเครื่องมือผู้ดูแลระบบ"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </header>
      )}

      {/* Mobile & Tablet Dropdown Navigation (Admin Only) */}
      {isAdmin && mobileMenuOpen && (
        <div className="lg:hidden bg-[#262238] text-white border-b border-white/10 px-3 py-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`w-full min-h-[44px] px-3 rounded-lg text-sm font-semibold flex items-center gap-2 ${
                  active ? 'bg-[#6D28D9] text-white' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleStudioLogout}
            className="w-full min-h-[44px] px-3 rounded-lg text-sm font-semibold flex items-center gap-2 text-rose-200 hover:bg-white/10 border-t border-white/10 mt-1 pt-1"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="truncate">ออกจากโหมดผู้ดูแล</span>
          </button>
        </div>
      )}

      {/* Keep LivePreviewPane mounted so switching Admin tabs preserves the unlocked session */}
      <div className={activeTab === 'preview' || !isAdmin ? 'flex-1 min-h-0' : 'hidden'}>
        <LivePreviewPane
          isAdmin={isAdmin}
          logoutSignal={logoutSignal}
          onAdminStateChange={handleAdminStateChange}
        />
      </div>

      {/* Admin-Only Deployment & Documentation Views */}
      {isAdmin && activeTab === 'code-gs' && (
        <div className="flex-1 min-h-0">
          {sources ? (
            <CodeViewerPane
              fileName="Code.gs"
              subtitle="ส่วนที่ 2: Google Apps Script Backend ฉบับสมบูรณ์ (Google Sheets + Google Drive + Backend Passcode Auth)"
              code={sources.codeGs}
              mimeType="text/plain;charset=utf-8;"
            />
          ) : (
            <div className="max-w-3xl mx-auto p-6 text-center text-sm text-slate-600">
              {sourcesError || 'กำลังโหลดไฟล์ Code.gs จากเซิร์ฟเวอร์...'}
            </div>
          )}
        </div>
      )}

      {isAdmin && activeTab === 'index-html' && (
        <div className="flex-1 min-h-0">
          {sources ? (
            <CodeViewerPane
              fileName="index.html"
              subtitle="ส่วนที่ 3: Single-File Frontend (รองรับทั้ง Google Apps Script และอัปขึ้น Netlify แบบเชื่อม API)"
              code={sources.indexHtml}
              mimeType="text/html;charset=utf-8;"
              enableNetlifyBuilder
            />
          ) : (
            <div className="max-w-3xl mx-auto p-6 text-center text-sm text-slate-600">
              {sourcesError || 'กำลังโหลดไฟล์ index.html จากเซิร์ฟเวอร์...'}
            </div>
          )}
        </div>
      )}

      {isAdmin && activeTab === 'guide' && (
        <div className="flex-1 min-h-0">
          <GuidePane />
        </div>
      )}

      {isAdmin && activeTab === 'checklist' && (
        <div className="flex-1 min-h-0">
          <ChecklistPane />
        </div>
      )}
    </div>
  );
}
