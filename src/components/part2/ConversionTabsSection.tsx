import { AlertCircle, Calculator, Crown, Diamond, Gem, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  ABILITY_STONE_ROWS,
  ACCESSORY_CONVERSION_ROWS,
  SIDEREAL_CONVERSION_ROWS,
  T1_T4_ROUNDING_TABLE,
  VALID_ROLLS_INFO,
  type TransitionSubTabId,
} from '@/data/part2Data';
import GearConverterWidget from './GearConverterWidget';

const TABS: { id: TransitionSubTabId; label: string; short: string; icon: typeof Calculator }[] = [
  { id: 'ilvl', label: '16 Slot & Mốc ilvl', short: '16 Slot & ilvl', icon: Calculator },
  { id: 'accessories', label: 'Accessories 67+ & Bracelet', short: 'Acc 67+ & Bracelet', icon: Gem },
  { id: 'stone', label: 'Ability Stone', short: 'Ability Stone', icon: Diamond },
  { id: 'sidereal', label: 'Sidereal Weapon', short: 'Sidereal', icon: Crown },
];

interface ConversionTabsSectionProps {
  requestedSubTab?: { tab: TransitionSubTabId; seq: number } | null;
}

export default function ConversionTabsSection({ requestedSubTab }: ConversionTabsSectionProps) {
  const [activeTab, setActiveTab] = useState<TransitionSubTabId>(requestedSubTab?.tab ?? 'ilvl');

  useEffect(() => {
    if (requestedSubTab?.tab) {
      setActiveTab(requestedSubTab.tab);
    }
  }, [requestedSubTab]);

  return (
    <section id="transition" className="part2-section space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
            Global Transition • 04/12/2026
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            10. Bảng Quy Đổi Chính Thức &amp; Gear Converter
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Tra cứu đầy đủ quy tắc chuyển đổi từ Part 1 sang Part 2: 16 slot, Accessories Quality 67+, Bracelet, Ability Stone và 20 mốc Sidereal Weapon.
          </p>
        </div>
      </div>

      {/* 4 Interactive Tabs */}
      <div
        role="tablist"
        aria-label="Bảng quy đổi Global"
        className="part2-no-scrollbar flex gap-2 overflow-x-auto rounded-2xl border border-amber-500/20 bg-[#121722]/90 p-1.5"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                active
                  ? 'border border-amber-400/50 bg-gradient-to-r from-amber-500/25 to-amber-600/15 text-amber-200 shadow-sm shadow-amber-500/15'
                  : 'border border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-100'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-amber-300' : 'text-slate-400'}`} />
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.short}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: 16 Slot & Mốc ilvl */}
      {activeTab === 'ilvl' && (
        <div className="space-y-6">
          <GearConverterWidget />

          <div className="part2-card overflow-hidden rounded-2xl">
            <div className="border-b border-amber-500/15 px-4 py-3.5 sm:px-5">
              <h4 className="text-sm font-bold text-amber-200 sm:text-base">
                Bảng làm tròn Item Level chính thức (T1 – T4)
              </h4>
              <p className="mt-0.5 text-xs text-slate-400">
                Áp dụng quy tắc khoảng nửa mở <code className="text-sky-300">(min, max]</code>. Các dòng tô vàng là mốc nhảy cóc <strong className="text-amber-300">&gt;1770 → 1785–1815</strong>.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead className="bg-[#0d111a]/90 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Tier</th>
                    <th className="px-4 py-3">Mốc Item Level Part 1</th>
                    <th className="px-4 py-3">Phẩm chất &amp; Refine mới</th>
                    <th className="px-4 py-3 text-right">Item Level mới</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {T1_T4_ROUNDING_TABLE.map((row) => (
                    <tr
                      key={`${row.tier}-${row.range}`}
                      className={
                        row.highlight
                          ? 'bg-amber-500/10 text-amber-100'
                          : 'text-slate-200 hover:bg-white/[0.03]'
                      }
                    >
                      <td className="px-4 py-2.5 font-mono font-semibold text-sky-300">{row.tier}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">{row.range}</td>
                      <td className="px-4 py-2.5 font-medium">
                        {row.result}
                        {row.highlight && (
                          <span className="ml-2 rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                            NHẢY CÓC
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-white">
                        {row.newIlvl}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Accessories Quality 67+ & Bracelet */}
      {activeTab === 'accessories' && (
        <div className="space-y-5">
          <div className="part2-card-crimson rounded-2xl p-4 text-xs text-red-100 sm:p-5">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
              <div className="space-y-1.5">
                <p className="text-sm font-bold text-red-200">
                  Quy tắc chung Accessories Quality 67+ → Magic Infusion Scrolls (giữ nguyên số lần trade)
                </p>
                <ul className="list-disc space-y-1 pl-4 text-red-100/90">
                  <li><strong>Tier 3 Accessories bị xóa hoàn toàn.</strong></li>
                  <li>Dưới <strong>Quality 67</strong> hoặc dòng rác → đổi thành <strong>Luminous Gem Shards</strong> (quy ra Silver).</li>
                  <li><strong>Dòng thứ 3</strong> chỉ được tính cho tổ hợp <strong>High/High/High</strong> và <strong>High/High/Mid</strong>.</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="part2-card overflow-hidden rounded-2xl">
            <div className="border-b border-amber-500/15 px-4 py-3.5 sm:px-5">
              <h4 className="text-sm font-bold text-amber-200">
                Bảng quy đổi T4 Accessories → Magic Infusion Scrolls
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead className="bg-[#0d111a]/90 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Nhóm trang bị</th>
                    <th className="px-4 py-3">Tổ hợp dòng (Valid Rolls)</th>
                    <th className="px-4 py-3">Magic Infusion Scroll</th>
                    <th className="px-4 py-3">Ghi chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-200">
                  {ACCESSORY_CONVERSION_ROWS.map((row, idx) => (
                    <tr key={idx} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-2.5 font-medium text-slate-100">{row.group}</td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-sky-300">{row.rolls}</td>
                      <td className="px-4 py-2.5">
                        <span className="rounded-md border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-200">
                          {row.grade}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-400">{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Valid Rolls & Bracelet */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="part2-card rounded-2xl p-4 sm:p-5">
              <h5 className="text-sm font-bold text-amber-200">Danh sách Valid Rolls (DPS &amp; Support)</h5>
              <div className="mt-3 space-y-3 text-xs">
                <div className="rounded-xl border border-amber-500/20 bg-[#0d111a]/80 p-3">
                  <p className="font-semibold text-amber-300">DPS Valid Rolls</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                    {VALID_ROLLS_INFO.dps.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-emerald-500/20 bg-[#0d111a]/80 p-3">
                  <p className="font-semibold text-emerald-300">Support Valid Rolls</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                    {VALID_ROLLS_INFO.support.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="part2-card-cyan rounded-2xl p-4 sm:p-5">
              <h5 className="text-sm font-bold text-sky-200">Quy đổi T4 Bracelet → Insignia Scroll</h5>
              <div className="mt-3 space-y-3 text-xs text-slate-200">
                <p className="leading-relaxed">
                  Mỗi nhân vật chỉ tính <strong>1 chiếc Tier 4 Bracelet cao nhất đã imbue</strong> (đã mở dòng). Hệ thống quy đổi sang <strong>Insignia Scroll (Grade 1 – 21)</strong> tương ứng với chất lượng roll.
                </p>
                <div className="rounded-xl border border-sky-400/25 bg-[#0b0e14]/75 p-3">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                    <p className="text-slate-300">
                      <strong className="text-sky-200">Nhắc nhở trước bảo trì:</strong> Hãy <em>imbue (mở dòng)</em> toàn bộ T4 Bracelet chưa roll trên các nhân vật trong roster để không mất quyền quy đổi Insignia Scroll.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg border border-white/10 bg-[#0b0e14]/60 p-2.5">
                    <span className="text-slate-400">Giới hạn / nhân vật</span>
                    <p className="mt-0.5 font-mono font-bold text-white">1 chiếc cao nhất</p>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#0b0e14]/60 p-2.5">
                    <span className="text-slate-400">Thang quy đổi</span>
                    <p className="mt-0.5 font-mono font-bold text-sky-300">Grade 1 – 21</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Ability Stone */}
      {activeTab === 'stone' && (
        <div className="part2-card overflow-hidden rounded-2xl">
          <div className="border-b border-amber-500/15 px-4 py-4 sm:px-5">
            <h4 className="text-sm font-bold text-amber-200 sm:text-base">
              Ability Stone Conversion → Engraving Slot Lv.7
            </h4>
            <p className="mt-1 text-xs text-slate-400">
              Chỉ tính <strong>1 viên cao nhất trên mỗi nhân vật</strong>, <strong>bỏ qua hoàn toàn dòng đỏ (malus)</strong>. Mặc định mọi Engraving bắt đầu từ <strong>Relic Lv.0</strong>.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] border-collapse text-left text-xs">
              <thead className="bg-[#0d111a]/90 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Bậc cắt Ability Stone</th>
                  <th className="px-4 py-3">Kết quả quy đổi</th>
                  <th className="px-4 py-3 text-right">Phân hạng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {ABILITY_STONE_ROWS.map((row) => (
                  <tr key={row.cut} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-mono text-sm font-bold text-white">{row.cut}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-300">{row.slots}</td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          row.tone === 'gold'
                            ? 'border-amber-400/45 bg-amber-500/20 text-amber-200'
                            : row.tone === 'cyan'
                              ? 'border-sky-400/45 bg-sky-500/20 text-sky-200'
                              : row.tone === 'emerald'
                                ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                                : 'border-slate-500/45 bg-slate-500/20 text-slate-300'
                        }`}
                      >
                        {row.badge}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-white/10 bg-[#0d111a]/60 px-4 py-3 text-xs text-slate-300 sm:px-5">
            <strong className="text-amber-300">Lời khuyên:</strong> Ngừng tốn Pheon cắt Ability Stone mới ngay từ bây giờ; sau Part 2 có thể nâng thẳng từng ô Engraving lên Lv.7 với tỷ lệ <strong>100% thành công</strong>.
          </div>
        </div>
      )}

      {/* TAB 4: Sidereal Weapon */}
      {activeTab === 'sidereal' && (
        <div className="part2-card overflow-hidden rounded-2xl">
          <div className="border-b border-amber-500/15 px-4 py-4 sm:px-5">
            <h4 className="text-sm font-bold text-amber-200 sm:text-base">
              Sidereal Weapon Transfer &amp; Refund (20 mốc đầy đủ: Evo 0 → Evo 10 + Ella 3)
            </h4>
            <p className="mt-1 text-xs text-slate-400">
              Vũ khí Sidereal chuyển sang dòng <strong>Elgic</strong>. Riêng mốc <strong>Evo 9 + E3 (1800)</strong> lên <strong>Elgic Lv.4 (1840, Honing 25)</strong> thì 5 món phụ được cấp theo Weapon +25.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead className="bg-[#0d111a]/90 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Mốc Sidereal</th>
                  <th className="px-4 py-3">ilvl cũ</th>
                  <th className="px-4 py-3">Elgic mới</th>
                  <th className="px-4 py-3 text-right">ilvl mới</th>
                  <th className="px-4 py-3 text-right">Honing</th>
                  <th className="px-4 py-3 text-right">Hoàn Energy</th>
                  <th className="px-4 py-3 text-right">Hoàn Kits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {SIDEREAL_CONVERSION_ROWS.map((row) => (
                  <tr
                    key={row.sidereal}
                    className={
                      row.highlight
                        ? 'bg-amber-500/12 text-amber-100'
                        : 'text-slate-200 hover:bg-white/[0.03]'
                    }
                  >
                    <td className="px-4 py-2.5 font-mono font-bold text-white">{row.sidereal}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-400">{row.ilvlOld}</td>
                    <td className="px-4 py-2.5 font-semibold text-amber-300">{row.target}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-white">
                      {row.newIlvl}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-sky-300">
                      +{row.honing}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-300">
                      {row.refundEnergy}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-300">
                      {row.refundKits}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-white/10 bg-[#0d111a]/60 px-4 py-3 text-[11px] text-slate-400 sm:px-5">
            * Số liệu hoàn trả (Energy / Kits) cho từng mốc giữa có thể được tinh chỉnh nhẹ theo patch notes chính thức từ Amazon Games; dải Evo 6+E1 / Evo 7+E1 / Evo 6+E2 hoàn 40–60 Energy và 11,500–20,000 Kits; dải Evo 7+E3 / Evo 8+E1 hoàn 20–30 Energy và 14,500–8,500 Kits.
          </div>
        </div>
      )}
    </section>
  );
}
