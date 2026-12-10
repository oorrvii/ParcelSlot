import Link from "next/link";

/** Parcel corner (cut top-right) with a time-window notch. */
export function WordmarkMark({ size = 22, tone = "default" }: { size?: number; tone?: "default" | "light" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 3h13l5 5v13H3z" fill={tone === "light" ? "var(--clay)" : "var(--forest)"} />
      <rect x="8" y="12" width="8" height="3" rx="1" fill={tone === "light" ? "var(--forest-dark)" : "var(--surface)"} />
    </svg>
  );
}

export function Wordmark({ href = "/home", tone = "default" }: { href?: string; tone?: "default" | "light" }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2">
      <WordmarkMark tone={tone} />
      <span className={`font-serif text-xl leading-none tracking-tight ${tone === "light" ? "text-white" : ""}`}>ParcelSlot</span>
    </Link>
  );
}
