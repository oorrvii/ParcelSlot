import Link from "next/link";
import { FeatureBento } from "@/components/landing/feature-bento";
import { HeroVisual } from "@/components/landing/hero-visual";
import { Wordmark } from "@/components/layout/wordmark";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/lib/navigation";
import { getAuthContext, getPlatformContext } from "@/lib/auth/context";

export const metadata = {
  title: "ParcelSlot · Scheduled deliveries for your community",
  description: "Parcels are received at your society's desk, you choose a delivery window, and a runner brings it to your door.",
};

async function isSignedIn(): Promise<boolean> {
  try {
    await getAuthContext();
    return true;
  } catch {
    try {
      await getPlatformContext();
      return true;
    } catch {
      return false;
    }
  }
}

const TRUST = ["Received at an authorised desk", "You choose the window", "Confirmed by a one-time code", "A full audit trail"];

const STEPS: Array<{ n: string; icon: IconName; title: string; text: string }> = [
  { n: "01", icon: "box", title: "Received at the desk", text: "Your society's authorised staff register each parcel the moment it arrives, and you are notified straight away." },
  { n: "02", icon: "calendar", title: "Choose a time", text: "Pick a delivery window that suits your day. A window is a stretch of time, not an exact-minute appointment." },
  { n: "03", icon: "check", title: "Delivered to your door", text: "A runner brings the parcel within your window. You share a one-time code to confirm the handover." },
];

const ROLES: Array<{ icon: IconName; title: string; lines: string[] }> = [
  { icon: "user", title: "Residents", lines: ["Track every parcel", "Book, change or cancel a window"] },
  { icon: "plus", title: "Receiving desk", lines: ["Register parcels in seconds", "Search by name or flat"] },
  { icon: "route", title: "Runners", lines: ["A route grouped by window", "Complete with the resident's code"] },
  { icon: "chart", title: "Society admins", lines: ["Capacity, runners and reports", "Settings and a full audit log"] },
];

export default async function Home() {
  const signedIn = await isSignedIn();
  const cta = signedIn ? { href: "/home", label: "Open my area" } : { href: "/login", label: "Sign in" };
  const big = "min-h-12 px-6 text-base";

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <section
        className="relative overflow-x-clip"
        style={{
          background:
            "radial-gradient(70% 55% at 85% -5%, color-mix(in srgb, var(--clay) 22%, transparent), transparent 70%), radial-gradient(60% 50% at 0% 25%, color-mix(in srgb, var(--forest) 12%, transparent), transparent 70%)",
        }}
      >
        <header className="mx-auto flex max-w-[1480px] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-10 xl:px-16">
          <Wordmark href="/" />
          <nav aria-label="Site" className="flex items-center gap-1 text-sm sm:gap-3">
            <a href="#how" className="hidden min-h-11 items-center px-3 hover:underline sm:inline-flex">
              How it works
            </a>
            <a href="#roles" className="hidden min-h-11 items-center px-3 hover:underline sm:inline-flex">
              Who it&apos;s for
            </a>
            <Link href={cta.href} className={buttonStyles("secondary")}>
              {cta.label}
            </Link>
          </nav>
        </header>

        <div className="mx-auto grid max-w-[1480px] gap-14 xl:gap-20 px-4 pb-20 pt-8 sm:px-6 lg:px-10 xl:px-16 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:pt-16">
          <div>
            <p className="rise inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--clay)" }} />
              Scheduled deliveries for your community
            </p>
            <h1 className="rise rise-2 mt-5 font-serif text-5xl leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl xl:text-[5.5rem]">
              Your parcel.{" "}
              <br className="hidden sm:block" />
              <em className="relative italic text-forest">
                Your time.
                <svg aria-hidden="true" viewBox="0 0 220 14" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-full">
                  <path d="M2 9 C 40 2, 80 13, 118 6 S 190 3, 218 8" fill="none" stroke="var(--clay)" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </em>
            </h1>
            <p className="rise rise-3 mt-7 max-w-xl text-lg leading-relaxed text-muted xl:max-w-2xl xl:text-xl">
              ParcelSlot turns the pile of parcels at the gate into deliveries you can plan around. Your parcel is received at your society&apos;s
              authorised desk, you choose a delivery window, and a runner brings it to your door.
            </p>
            <div className="rise rise-3 mt-8 flex flex-wrap gap-3">
              <Link href="/login" className={buttonStyles("primary", `${big} shadow-lg`)}>
                Explore the demo
              </Link>
              <a href="#how" className={buttonStyles("secondary", big)}>
                How it works
              </a>
            </div>
            <p className="mt-4 text-xs text-muted">Availability depends on participating societies.</p>
          </div>

          <div>
            <HeroVisual />
            <p className="mt-2 text-center text-xs text-muted">Illustrative preview · sample data</p>
          </div>
        </div>
      </section>

      <section aria-label="Highlights" className="border-y border-line bg-surface">
        <ul className="mx-auto grid max-w-[1480px] gap-x-6 gap-y-3 px-4 py-5 text-sm sm:grid-cols-2 sm:px-6 lg:px-10 xl:px-16 lg:grid-cols-4">
          {TRUST.map((t) => (
            <li key={t} className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white" style={{ background: "var(--forest)" }}>
                <Icon name="check" size={14} />
              </span>
              {t}
            </li>
          ))}
        </ul>
      </section>

      <section id="how" aria-labelledby="how-title" className="mx-auto max-w-[1480px] px-4 py-20 sm:px-6 lg:px-10 xl:px-16">
        <h2 id="how-title" className="font-serif text-4xl tracking-tight sm:text-5xl xl:text-6xl">
          How it works
        </h2>
        <p className="mt-3 max-w-xl text-muted">Three steps from the gate to your door.</p>
        <ol className="mt-12 grid gap-12 md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n}>
              <div className="flex items-center gap-4">
                <span className="font-serif text-6xl leading-none text-forest">{s.n}</span>
                <span aria-hidden="true" className="hidden h-px flex-1 bg-line md:block" />
              </div>
              <span aria-hidden="true" className="mt-6 flex h-12 w-12 items-center justify-center rounded-xl text-forest-dark" style={{ background: "var(--tint-forest)" }}>
                <Icon name={s.icon} size={22} />
              </span>
              <h3 className="mt-4 text-xl font-semibold tracking-tight">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="features-title" className="border-t border-line bg-subtle-bg">
        <div className="mx-auto max-w-[1480px] px-4 py-20 sm:px-6 lg:px-10 xl:px-16">
          <h2 id="features-title" className="font-serif text-4xl tracking-tight sm:text-5xl xl:text-6xl">
            Built for the whole building
          </h2>
          <p className="mt-3 max-w-xl text-muted">Calm for residents, fast for the desk, clear for runners, in control for admins.</p>
          <div className="mt-10">
            <FeatureBento />
          </div>
        </div>
      </section>

      <section id="roles" aria-labelledby="roles-title" className="mx-auto max-w-[1480px] px-4 py-20 sm:px-6 lg:px-10 xl:px-16">
        <h2 id="roles-title" className="font-serif text-4xl tracking-tight sm:text-5xl xl:text-6xl">
          One platform, four views
        </h2>
        <ul className="mt-10 grid divide-y divide-line border-y border-line md:grid-cols-4 md:divide-x md:divide-y-0">
          {ROLES.map((r) => (
            <li key={r.title} className="p-6">
              <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-lg text-white" style={{ background: "var(--forest)" }}>
                <Icon name={r.icon} size={20} />
              </span>
              <h3 className="mt-4 text-lg font-semibold tracking-tight">{r.title}</h3>
              <ul className="mt-2 space-y-1 text-sm text-muted">
                {r.lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section id="societies" aria-labelledby="societies-title" className="px-4 pb-20 sm:px-6 lg:px-10 xl:px-16">
        <div
          className="relative mx-auto max-w-[1480px] overflow-hidden rounded-3xl px-6 py-14 text-white sm:px-12 sm:py-16"
          style={{ background: "linear-gradient(135deg, var(--forest) 0%, var(--forest-dark) 100%)" }}
        >
          <div aria-hidden="true" className="absolute -right-20 -top-24 h-72 w-72 rounded-full opacity-50 blur-3xl" style={{ background: "var(--clay)" }} />
          <h2 id="societies-title" className="relative max-w-2xl font-serif text-4xl leading-tight tracking-tight sm:text-5xl">
            Bring calm to your society&apos;s gate.
          </h2>
          <p className="relative mt-4 max-w-xl leading-relaxed text-white/80">
            ParcelSlot is built for apartment communities that receive parcels at a manned desk. Try the demo to see the resident, receiving desk,
            runner and admin views, all with synthetic data.
          </p>
          <div className="relative mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/login"
              className="inline-flex min-h-12 items-center rounded-md px-6 text-base font-semibold transition-transform duration-150 hover:-translate-y-0.5"
              style={{ background: "var(--clay)", color: "var(--on-accent)" }}
            >
              Explore the demo
            </Link>
            <p className="text-sm text-white/80">
              To bring ParcelSlot to your society, write to{" "}
              <a href="mailto:buildandbeyond.studio@gmail.com" className="font-medium text-white underline underline-offset-2">
                buildandbeyond.studio@gmail.com
              </a>
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-4 px-4 py-8 text-xs text-muted sm:px-6 lg:px-10 xl:px-16">
          <div>
            <Wordmark href="/" />
            <p className="mt-2">Scheduled deliveries for your community.</p>
          </div>
          <div className="space-y-1 text-right">
            <p>Demo build. Every name, flat, parcel and delivery shown is synthetic.</p>
            <p>
              Contact:{" "}
              <a href="mailto:buildandbeyond.studio@gmail.com" className="text-forest underline underline-offset-2">
                buildandbeyond.studio@gmail.com
              </a>
            </p>
          </div>
        </div>
      </footer>

    </div>
  );
}
