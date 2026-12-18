import { AlertTriangle, BookOpen, CheckCircle2, Wrench } from 'lucide-react';
import {
  INSTALLATION_STEPS,
  MAINTENANCE_TOPICS,
  SYSTEM_OVERVIEW_ITEMS,
  TROUBLESHOOTING_ITEMS,
} from '../data/deliveryContent';

export function GuidePane() {
  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-6 space-y-8">
      {/* Part 1: System Overview */}
      <section aria-labelledby="overview-heading">
        <div className="flex items-center gap-2.5 mb-3">
          <BookOpen className="w-5 h-5 text-[#5B21B6]" />
          <h2 id="overview-heading" className="text-xl font-bold text-slate-900">
            ส่วนที่ 1: ภาพรวมระบบ (System Overview)
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {SYSTEM_OVERVIEW_ITEMS.map((item) => (
            <div key={item.title} className="bg-white border border-slate-200 rounded-xl p-4">
              <h3 className="text-base font-bold text-slate-900 mb-1.5">{item.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Part 4: 15-Step Installation Guide */}
      <section aria-labelledby="install-heading">
        <div className="flex items-center gap-2.5 mb-3">
          <CheckCircle2 className="w-5 h-5 text-[#5B21B6]" />
          <h2 id="install-heading" className="text-xl font-bold text-slate-900">
            ส่วนที่ 4: คู่มือติดตั้งแบบ Step by Step (15 ขั้นตอน)
          </h2>
        </div>
        <p className="text-sm text-slate-600 mb-4">
          ออกแบบสำหรับผู้ดูแลกลุ่มบริหารงานวิชาการที่ไม่มีพื้นฐานการเขียนโปรแกรม ทำตามทีละขั้นตอนตั้งแต่สร้าง Google Sheets จนถึงเผยแพร่ใช้งานจริง
        </p>

        <div className="space-y-3">
          {INSTALLATION_STEPS.map((s) => (
            <article key={s.step} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-lg bg-[#F3EFFE] text-[#5B21B6] font-bold text-sm flex items-center justify-center shrink-0 tabular-nums">
                  {s.step}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-slate-900 mb-2">
                    STEP {s.step}: {s.title}
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                    {s.details.map((line, i) => (
                      <li key={i} className="leading-relaxed">
                        {line}
                      </li>
                    ))}
                  </ul>
                  {s.tip && (
                    <p className="mt-2.5 text-xs text-[#5B21B6] bg-[#F3EFFE] border border-[#DDD6FE] rounded-lg px-3 py-2">
                      หมายเหตุ: {s.tip}
                    </p>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Maintenance, Backup & Updates */}
      <section aria-labelledby="maintenance-heading">
        <div className="flex items-center gap-2.5 mb-3">
          <Wrench className="w-5 h-5 text-[#5B21B6]" />
          <h2 id="maintenance-heading" className="text-xl font-bold text-slate-900">
            การดูแลระบบ การสำรองข้อมูล และการอัปเดตเวอร์ชัน
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {MAINTENANCE_TOPICS.map((topic) => (
            <div key={topic.title} className="bg-white border border-slate-200 rounded-xl p-4">
              <h3 className="text-base font-bold text-slate-900 mb-2">{topic.title}</h3>
              <ol className="space-y-1.5 text-sm text-slate-700 list-decimal pl-5">
                {topic.steps.map((step, i) => (
                  <li key={i} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      {/* Part 6: Troubleshooting */}
      <section aria-labelledby="troubleshoot-heading">
        <div className="flex items-center gap-2.5 mb-3">
          <AlertTriangle className="w-5 h-5 text-amber-600" />
          <h2 id="troubleshoot-heading" className="text-xl font-bold text-slate-900">
            ส่วนที่ 6: การแก้ไขปัญหาที่พบบ่อย (Troubleshooting)
          </h2>
        </div>
        <div className="space-y-3">
          {TROUBLESHOOTING_ITEMS.map((item) => (
            <div key={item.problem} className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <h3 className="text-base font-bold text-slate-900 mb-1.5">{item.problem}</h3>
              <p className="text-sm text-slate-600 mb-2">
                <span className="font-semibold text-slate-800">สาเหตุ:</span> {item.cause}
              </p>
              <div className="text-sm text-slate-700">
                <span className="font-semibold text-slate-800">วิธีแก้ไข:</span>
                <ul className="list-disc pl-5 mt-1 space-y-1">
                  {item.solution.map((sol, i) => (
                    <li key={i} className="leading-relaxed">
                      {sol}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
