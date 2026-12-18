import { useEffect, useMemo, useRef, useState } from 'react';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
import rawGasIndexHtml from '../../gas/index.html?raw';
import { buildPreviewSrcDoc } from '../lib/gasPreviewHost';

type ViewportPreset = 'full' | '768' | '390' | '320';

interface LivePreviewPaneProps {
  isAdmin: boolean;
  logoutSignal: number;
  onAdminStateChange: (isAdmin: boolean, token: string) => void;
}

export function LivePreviewPane({
  isAdmin,
  logoutSignal,
  onAdminStateChange,
}: LivePreviewPaneProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const onAdminStateChangeRef = useRef(onAdminStateChange);
  onAdminStateChangeRef.current = onAdminStateChange;

  const [viewport, setViewport] = useState<ViewportPreset>('full');
  const srcDoc = useMemo(() => buildPreviewSrcDoc(rawGasIndexHtml), []);

  useEffect(() => {
    async function forwardGasCall(
      iframeWindow: Window,
      callId: string,
      fnName: string,
      args: unknown[],
    ) {
      try {
        const response = await fetch('/api/gas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fnName, args: args || [] }),
        });

        const payload = (await response.json()) as {
          ok?: boolean;
          result?: unknown;
          error?: string;
        };

        if (!response.ok || !payload.ok) {
          iframeWindow.postMessage(
            {
              type: 'ADC_GAS_RESPONSE',
              callId,
              ok: false,
              error: payload.error || 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้',
            },
            '*',
          );
          return;
        }

        iframeWindow.postMessage(
          {
            type: 'ADC_GAS_RESPONSE',
            callId,
            ok: true,
            result: payload.result,
          },
          '*',
        );
      } catch (err) {
        iframeWindow.postMessage(
          {
            type: 'ADC_GAS_RESPONSE',
            callId,
            ok: false,
            error:
              err instanceof Error
                ? err.message
                : 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์',
          },
          '*',
        );
      }
    }

    function onMessage(event: MessageEvent) {
      const iframeWindow = iframeRef.current?.contentWindow;
      if (!iframeWindow || event.source !== iframeWindow) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'ADC_ADMIN_STATE') {
        onAdminStateChangeRef.current(
          Boolean(data.isAdmin),
          typeof data.token === 'string' ? data.token : '',
        );
        return;
      }

      if (data.type === 'ADC_GAS_CALL') {
        const { callId, fnName, args } = data as {
          callId: string;
          fnName: string;
          args: unknown[];
        };
        void forwardGasCall(iframeWindow, callId, fnName, args);
      }
    }

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (logoutSignal <= 0) return;
    setViewport('full');
    const iframeWindow = iframeRef.current?.contentWindow;
    if (iframeWindow) {
      iframeWindow.postMessage({ type: 'ADC_PARENT_LOGOUT' }, '*');
    }
  }, [logoutSignal]);

  const widthStyle = !isAdmin || viewport === 'full' ? '100%' : `${viewport}px`;

  return (
    <div
      className={
        isAdmin
          ? 'flex flex-col h-[calc(100vh-52px)] bg-[#EEF0F6]'
          : 'flex flex-col h-screen bg-[#F6F7FB]'
      }
    >
      {isAdmin && (
        <div className="hidden lg:flex bg-white border-b border-slate-200 px-4 py-1.5 items-center justify-between gap-2 text-xs">
          <span className="text-slate-600 font-medium">
            โหมดผู้ดูแลระบบ · แสดงตัวอย่างหน้าเว็บจริง (เชื่อมต่อเซิร์ฟเวอร์)
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium mr-1">จำลองขนาดจอ:</span>
            {(
              [
                { id: 'full', label: 'เต็มจอ', icon: Monitor },
                { id: '768', label: '768px', icon: Tablet },
                { id: '390', label: '390px', icon: Smartphone },
                { id: '320', label: '320px', icon: Smartphone },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setViewport(item.id)}
                  className={`px-2.5 py-1 rounded-md font-medium inline-flex items-center gap-1 border transition-colors whitespace-nowrap ${
                    viewport === item.id
                      ? 'bg-[#F3EFFE] border-[#DDD6FE] text-[#5B21B6]'
                      : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="tabular-nums">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-auto flex justify-center">
        <div
          style={{ width: widthStyle, maxWidth: '100%' }}
          className={`h-full bg-white transition-all ${
            isAdmin && viewport !== 'full'
              ? 'my-3 shadow-md border border-slate-300 rounded-xl overflow-hidden'
              : ''
          }`}
        >
          <iframe
            ref={iframeRef}
            srcDoc={srcDoc}
            title="ระบบดาวน์โหลดเอกสารวิชาการ (Academic Document Center)"
            className="w-full h-full border-0 block"
            sandbox="allow-scripts allow-forms allow-modals allow-downloads allow-popups allow-popups-to-escape-sandbox"
          />
        </div>
      </div>
    </div>
  );
}
