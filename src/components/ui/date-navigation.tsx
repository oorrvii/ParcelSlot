import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { inputClass } from "@/components/ui/form-field";

type Props = { basePath: string; dateKey: string; label: string; prevKey: string; nextKey: string; todayKey: string };

export function DateNavigation({ basePath, dateKey, label, prevKey, nextKey, todayKey }: Props) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      <Link href={`${basePath}?date=${prevKey}`} aria-label="Previous day" className={buttonStyles("secondary", "px-3")}>
        ←
      </Link>
      <p className="min-w-40 text-center text-sm font-semibold" aria-live="polite">
        {label}
      </p>
      <Link href={`${basePath}?date=${nextKey}`} aria-label="Next day" className={buttonStyles("secondary", "px-3")}>
        →
      </Link>
      {dateKey !== todayKey ? (
        <Link href={basePath} className={buttonStyles("ghost")}>
          Today
        </Link>
      ) : null}
      <form method="get" action={basePath} className="ml-auto flex items-center gap-2">
        <label htmlFor="board-date" className="sr-only">
          Jump to date
        </label>
        <input id="board-date" type="date" name="date" defaultValue={dateKey} className={`${inputClass} w-auto`} />
        <button type="submit" className={buttonStyles("secondary")}>
          Go
        </button>
      </form>
    </div>
  );
}
