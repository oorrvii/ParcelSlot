import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";

const WINDOWS = [
  { label: "9–11 am", note: "6 / 8", pct: 75, tone: "bg-amber" },
  { label: "11 am–1 pm", note: "8 / 8 · at capacity", pct: 100, tone: "bg-danger" },
  { label: "4–6 pm", note: "3 / 8", pct: 38, tone: "bg-forest" },
];

const ROWS = [
  { flat: "A-304", resident: "Sample resident", status: "SCHEDULED" as const, runner: "Runner 1" },
  { flat: "B-102", resident: "Sample resident", status: "ASSIGNED" as const, runner: "Runner 2" },
  { flat: "A-101", resident: "Sample resident", status: "OUT_FOR_DELIVERY" as const, runner: "Runner 1" },
];

/** Illustration only: a schedule board, a phone and two floating notifications, all with sample data. */
export function HeroVisual() {
  return (
    <figure aria-hidden="true" className="relative mx-auto w-full max-w-[580px] xl:max-w-[700px] select-none pb-14 pt-4 sm:pb-16">
      <div
        className="absolute -inset-4 -z-10 opacity-80 blur-3xl"
        style={{
          background:
            "radial-gradient(55% 55% at 75% 20%, color-mix(in srgb, var(--clay) 40%, transparent), transparent), radial-gradient(55% 55% at 15% 85%, color-mix(in srgb, var(--forest) 35%, transparent), transparent)",
        }}
      />

      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_40px_90px_-40px_rgba(15,23,42,0.5)]">
        <div className="flex items-center gap-1.5 border-b border-line bg-subtle-bg px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-line" />
          <span className="h-2.5 w-2.5 rounded-full bg-line" />
          <span className="h-2.5 w-2.5 rounded-full bg-line" />
          <span className="ml-3 text-[11px] text-muted">Schedule · Tue 18 Nov</span>
        </div>
        <div className="space-y-4 p-4">
          <ul className="grid grid-cols-3 gap-2">
            {WINDOWS.map((w) => (
              <li key={w.label} className="rounded-lg border border-line p-2.5">
                <p className="text-[11px] font-semibold">{w.label}</p>
                <p className="mt-0.5 text-[10px] text-muted">{w.note}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-subtle-bg">
                  <div className={`h-full ${w.tone}`} style={{ width: `${w.pct}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {ROWS.map((r, i) => (
              <li key={r.flat} className={`flex items-center justify-between gap-2 px-3 py-2.5 ${i === 2 ? "hidden sm:flex" : ""}`}>
                <div>
                  <p className="text-xs font-semibold">Flat {r.flat}</p>
                  <p className="text-[10px] text-muted">{r.runner}</p>
                </div>
                <StatusBadge status={r.status} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div
        className="float-slow absolute -bottom-1 left-0 w-[188px] rounded-[30px] border-[6px] border-ink bg-surface p-3 shadow-[0_30px_60px_-20px_rgba(15,23,42,0.6)] sm:-left-8"
        style={{ animationDelay: "0.5s" }}
      >
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line" />
        <p className="text-[10px] text-muted">Next delivery</p>
        <p className="text-sm font-semibold leading-tight">Tue, 11 am – 1 pm</p>
        <div className="mt-1.5">
          <StatusBadge status="OUT_FOR_DELIVERY" />
        </div>
        <div className="mt-3 rounded-lg p-2" style={{ background: "var(--tint-amber)" }}>
          <p className="text-[10px] font-medium" style={{ color: "#6f5110" }}>
            Your delivery code
          </p>
          <div className="mt-1 flex gap-1">
            {"482916".split("").map((d, i) => (
              <span key={i} className="flex h-7 w-5 items-center justify-center rounded bg-surface font-mono text-sm font-semibold">
                {d}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="float-slow absolute -right-1 top-0 flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-lg sm:-right-6">
        <span className="flex h-7 w-7 items-center justify-center rounded-full text-white" style={{ background: "var(--forest)" }}>
          <Icon name="box" size={15} />
        </span>
        <span>
          <b className="block">Parcel received</b>
          <span className="text-muted">Flat A-304 · 2:14 pm</span>
        </span>
      </div>

      <div className="float-slow absolute -right-1 bottom-3 flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-lg sm:-right-4" style={{ animationDelay: "1.2s" }}>
        <span className="flex h-7 w-7 items-center justify-center rounded-full" style={{ background: "var(--clay)", color: "var(--on-accent)" }}>
          <Icon name="check" size={15} />
        </span>
        <span>
          <b className="block">Delivered</b>
          <span className="text-muted">Code confirmed</span>
        </span>
      </div>

      <figcaption className="sr-only">Illustrative preview with sample data</figcaption>
    </figure>
  );
}
