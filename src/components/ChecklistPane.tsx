import { useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, Clock } from 'lucide-react';
import { ACCEPTANCE_CHECKLIST } from '../data/deliveryContent';
import { DEFAULT_PAGE_SIZE, paginateItems } from '../lib/gasLogic';

export function ChecklistPane() {
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const item of ACCEPTANCE_CHECKLIST) {
      if (item.verificationStatus === 'code-and-preview-verified') {
        initial[item.id] = true;
      }
    }
    return initial;
  });

  const [filter, setFilter] = useState<'all' | 'verified' | 'gas-required'>('all');
  const [page, setPage] = useState(1);

  const verifiedByCodeCount = ACCEPTANCE_CHECKLIST.filter(
    (i) => i.verificationStatus === 'code-and-preview-verified',
  ).length;
  const requiresRealGasCount = ACCEPTANCE_CHECKLIST.length - verifiedByCodeCount;
  const totalChecked = Object.values(checkedIds).filter(Boolean).length;

  const visibleItems = ACCEPTANCE_CHECKLIST.filter((item) => {
    if (filter === 'verified') return item.verificationStatus === 'code-and-preview-verified';
    if (filter === 'gas-required') return item.verificationStatus === 'requires-real-gas-test';
    return true;
  });

  const paged = paginateItems(visibleItems, page, DEFAULT_PAGE_SIZE);

  function handleFilterChange(nextFilter: 'all' | 'verified' | 'gas-required') {
    setFilter(nextFilter);
    setPage(1);
  }

  function toggleItem(id: string) {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-6 space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <ClipboardCheck className="w-5 h-5 text-[#5B21B6]" />
              <h2 className="text-xl font-bold text-slate-900">
                ส่วนที่ 5: เกณฑ์ตรวจรับและทดสอบระบบ (Acceptance Test)
              </h2>
            </div>
            <p className="text-sm text-slate-600">
              รายงานผลตามจริงโดยแยกชัดเจนระหว่างรายการที่ตรวจสอบผ่านในระดับโค้ด/Unit Test/Live Preview แล้ว กับรายการที่ผู้ติดตั้งต้องทดสอบเพิ่มเติมบน Google Apps Script และอุปกรณ์จริงของโรงเรียน
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-sm tabular-nums max-w-full">
            <div>
              <div className="text-xs text-slate-500">ตรวจสอบโค้ดแล้ว</div>
              <div className="text-lg font-bold text-emerald-700">{verifiedByCodeCount} ข้อ</div>
            </div>
            <div className="hidden sm:block h-8 w-px bg-slate-200" />
            <div>
              <div className="text-xs text-slate-500">ต้องทดสอบบน GAS จริง</div>
              <div className="text-lg font-bold text-amber-700">{requiresRealGasCount} ข้อ</div>
            </div>
            <div className="hidden sm:block h-8 w-px bg-slate-200" />
            <div>
              <div className="text-xs text-slate-500">ติ๊กตรวจรับแล้ว</div>
              <div className="text-lg font-bold text-[#5B21B6]">
                {totalChecked}/{ACCEPTANCE_CHECKLIST.length}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex flex-wrap max-w-full bg-slate-100 p-1 rounded-lg gap-1" role="group" aria-label="กรองรายการตรวจรับ">
            {(
              [
                { id: 'all', label: `ทั้งหมด (${ACCEPTANCE_CHECKLIST.length})` },
                { id: 'verified', label: `ตรวจสอบโค้ดแล้ว (${verifiedByCodeCount})` },
                { id: 'gas-required', label: `ต้องทดสอบบน GAS จริง (${requiresRealGasCount})` },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => handleFilterChange(btn.id)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap max-w-full ${
                  filter === btn.id
                    ? 'bg-white text-[#5B21B6] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
          <div className="text-xs font-medium text-slate-500 tabular-nums">
            แสดง {paged.startIndex}–{paged.endIndex} จากทั้งหมด {paged.totalItems} รายการ (หน้า {paged.currentPage}/{paged.totalPages})
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {paged.items.map((item) => {
          const isChecked = Boolean(checkedIds[item.id]);
          const isCodeVerified = item.verificationStatus === 'code-and-preview-verified';
          return (
            <label
              key={item.id}
              className="flex items-start gap-3 p-4 hover:bg-slate-50/70 cursor-pointer transition-colors"
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggleItem(item.id)}
                className="mt-1 w-4 h-4 accent-[#5B21B6] rounded shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`text-sm font-semibold break-words ${isChecked ? 'text-slate-900' : 'text-slate-700'}`}>
                    {item.label}
                  </span>
                  {isCodeVerified ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>ผ่านตรวจโค้ด / Preview</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 whitespace-nowrap">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>รอทดสอบบน GAS จริง</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1 break-words">{item.note}</p>
              </div>
            </label>
          );
        })}
      </div>

      {paged.totalPages > 1 && (
        <nav
          aria-label="การแบ่งหน้าเกณฑ์ตรวจรับ"
          className="flex flex-wrap items-center justify-center gap-1.5 pt-1"
        >
          <button
            type="button"
            disabled={!paged.hasPrev}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold border border-slate-200 bg-white text-slate-700 hover:border-violet-300 hover:text-[#5B21B6] disabled:opacity-45 disabled:pointer-events-none transition-colors"
          >
            <ChevronLeft className="w-4 h-4 shrink-0" />
            <span>ก่อนหน้า</span>
          </button>

          {Array.from({ length: paged.totalPages }, (_, i) => i + 1).map((pNum) => (
            <button
              key={pNum}
              type="button"
              onClick={() => setPage(pNum)}
              aria-current={pNum === paged.currentPage ? 'page' : undefined}
              className={`min-w-[38px] px-2.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border tabular-nums transition-colors ${
                pNum === paged.currentPage
                  ? 'bg-[#5B21B6] border-[#4C1D95] text-white shadow-xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-violet-300 hover:text-[#5B21B6]'
              }`}
            >
              {pNum}
            </button>
          ))}

          <button
            type="button"
            disabled={!paged.hasNext}
            onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold border border-slate-200 bg-white text-slate-700 hover:border-violet-300 hover:text-[#5B21B6] disabled:opacity-45 disabled:pointer-events-none transition-colors"
          >
            <span>ถัดไป</span>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        </nav>
      )}
    </div>
  );
}

