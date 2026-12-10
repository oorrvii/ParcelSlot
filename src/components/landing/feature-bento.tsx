import type { ReactNode } from "react";

function Tile({ title, text, children, className = "" }: { title: string; text: string; children: ReactNode; className?: string }) {
  return (
    <li
      className={`group rounded-2xl border border-line bg-surface p-6 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_24px_50px_-30px_rgba(15,23,42,0.45)] ${className}`}
    >
      <div aria-hidden="true" className="mb-5 select-none">
        {children}
      </div>
      <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
    </li>
  );
}

const Bar = ({ pct, tone }: { pct: number; tone: string }) => (
  <div className="h-1.5 overflow-hidden rounded-full bg-subtle-bg">
    <div className={`h-full ${tone}`} style={{ width: `${pct}%` }} />
  </div>
);

export function FeatureBento() {
  return (
    <ul className="grid gap-4 md:grid-cols-6">
      <Tile
        className="md:col-span-4"
        title="Pick a window that fits your day"
        text="Choose a delivery window from the days ahead, see how many places are left, and change your mind whenever plans change."
      >
        <div className="mb-3 flex gap-2 text-xs">
          {["Mon 17", "Tue 18", "Wed 19", "Thu 20"].map((d, i) => (
            <span key={d} className={`rounded-md border px-2.5 py-1.5 ${i === 1 ? "border-forest bg-tint-forest font-medium text-forest-dark" : "border-line"}`}>
              {d}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["9–11 am", "2 left", 75, "bg-amber", false],
            ["11 am–1 pm", "5 left", 38, "bg-forest", true],
            ["4–6 pm", "Full", 100, "bg-danger", false],
            ["6–8 pm", "7 left", 13, "bg-forest", false],
          ].map(([l, n, p, t, sel]) => (
            <div key={String(l)} className={`rounded-lg border p-2.5 ${sel ? "border-forest bg-tint-forest" : "border-line"} ${n === "Full" ? "opacity-60" : ""}`}>
              <p className="text-xs font-semibold">{l}</p>
              <p className="mb-2 mt-0.5 text-[11px] text-muted">{n}</p>
              <Bar pct={Number(p)} tone={String(t)} />
            </div>
          ))}
        </div>
      </Tile>

      <Tile className="md:col-span-2" title="A one-time code at the door" text="Codes expire, allow a few attempts, and work only once, so a parcel only changes hands with the right person.">
        <div className="flex gap-1.5">
          {"482916".split("").map((d, i) => (
            <span key={i} className="flex h-11 w-8 items-center justify-center rounded-lg border border-line bg-subtle-bg font-mono text-lg font-semibold">
              {d}
            </span>
          ))}
        </div>
      </Tile>

      <Tile className="md:col-span-2" title="Capacity that cannot be overbooked" text="Bookings are protected at the database level, so two neighbours can never take the last place in a window.">
        <div className="space-y-3 text-xs">
          {[
            ["9–11 am", "5 / 8", 63, "bg-forest"],
            ["11 am–1 pm", "8 / 8", 100, "bg-danger"],
            ["4–6 pm", "2 / 8", 25, "bg-forest"],
          ].map(([l, n, p, t]) => (
            <div key={String(l)}>
              <div className="mb-1 flex justify-between">
                <span>{l}</span>
                <span className="font-mono text-muted">{n}</span>
              </div>
              <Bar pct={Number(p)} tone={String(t)} />
            </div>
          ))}
        </div>
      </Tile>

      <Tile className="md:col-span-2" title="A route runners can follow" text="Runners see the flat, the window and the pickup spot. Residents' names and contact details stay private.">
        <ul className="space-y-2">
          {[
            ["A-101", "11 am – 1 pm"],
            ["A-305", "11 am – 1 pm"],
            ["B-204", "4 – 6 pm"],
          ].map(([f, w]) => (
            <li key={f} className="flex items-baseline justify-between rounded-lg border border-line px-3 py-2">
              <span className="text-xl font-semibold tracking-tight">{f}</span>
              <span className="text-[11px] text-muted">{w}</span>
            </li>
          ))}
        </ul>
      </Tile>

      <Tile className="md:col-span-2" title="Every step on the record" text="Each status change is logged with who and when, and admins get a full audit log of changes in their society.">
        <ol className="space-y-2.5 border-l border-line pl-4 text-xs">
          {["Received at the desk", "Delivery time chosen", "Runner assigned", "Delivered"].map((t, i) => (
            <li key={t} className="relative">
              <span
                className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 ${i === 3 ? "border-forest bg-forest" : "border-muted bg-surface"}`}
              />
              {t}
            </li>
          ))}
        </ol>
      </Tile>
    </ul>
  );
}
