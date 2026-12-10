import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";
import { categoryLabel } from "@/lib/format";
import type { RunnerTask } from "@/server/services/delivery";

type Group = { key: string; title: string; tasks: RunnerTask[] };

function group(tasks: RunnerTask[]): Group[] {
  const map = new Map<string, Group>();
  for (const t of tasks) {
    const key = `${t.dateKey ?? ""}|${t.windowLabel ?? ""}`;
    const title = t.dateLabel && t.windowLabel ? `${t.dateLabel} · ${t.windowLabel}` : "Time not set";
    const g = map.get(key) ?? { key, title, tasks: [] };
    g.tasks.push(t);
    map.set(key, g);
  }
  return [...map.values()];
}

export function RunnerTaskList({ tasks }: { tasks: RunnerTask[] }) {
  return (
    <div className="space-y-8">
      {group(tasks).map((g) => (
        <section key={g.key} aria-label={g.title}>
          <h2 className="mb-3 text-sm font-semibold">
            {g.title} <span className="font-normal text-muted">· {g.tasks.length} {g.tasks.length === 1 ? "delivery" : "deliveries"}</span>
          </h2>
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {g.tasks.map((t) => (
              <li key={t.assignmentId}>
                <Link href={`/runner/tasks/${t.assignmentId}`} className="flex min-h-16 items-center justify-between gap-4 px-4 py-3 hover:bg-subtle-bg">
                  <div className="min-w-0">
                    <p className="text-2xl font-semibold tracking-tight">{t.flatLabel}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      <span className="font-mono">{t.parcelCode}</span> · {t.carrierName} · {categoryLabel(t.category)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <StatusBadge status={t.parcelStatus} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
