import Link from "next/link";
import { LoginForm } from "@/features/auth/login-form";
import { Wordmark } from "@/components/layout/wordmark";

export const metadata = { title: "Sign in · ParcelSlot" };

export default function LoginPage() {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside
        className="relative hidden overflow-hidden px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between"
        style={{ background: "linear-gradient(160deg, var(--forest) 0%, var(--forest-dark) 100%)" }}
      >
        <div aria-hidden="true" className="absolute -right-24 top-1/3 h-80 w-80 rounded-full opacity-40 blur-3xl" style={{ background: "var(--clay)" }} />
        <Wordmark href="/" tone="light" />
        <div className="relative">
          <p className="font-serif text-5xl leading-[1.05] tracking-tight">
            Your parcel.
            <br />
            <em className="italic" style={{ color: "var(--clay)" }}>
              Your time.
            </em>
          </p>
          <p className="mt-5 max-w-sm leading-relaxed text-white/75">
            Parcels received at your society&apos;s desk, delivered to your door in a window you choose.
          </p>
        </div>
        <p className="relative text-xs text-white/60">Demo build. Every name, flat and parcel is synthetic.</p>
      </aside>

      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="lg:hidden">
            <Wordmark href="/" />
          </div>
          <h1 className="mt-8 font-serif text-4xl tracking-tight lg:mt-0">Sign in</h1>
          <p className="mt-1 text-sm text-muted">Use the account your society set up for you.</p>
          <div className="mt-6 rounded-2xl border border-line bg-surface p-5 shadow-[0_24px_60px_-36px_rgba(15,23,42,0.4)]">
            <LoginForm />
          </div>
          <p className="mt-4 text-xs text-muted">Forgot your password? Ask your society admin to reset it for you.</p>
          <div className="mt-6 rounded-xl border border-line bg-subtle-bg p-4 text-xs text-muted">
            <p className="font-medium text-ink">Demo mode</p>
            <p className="mt-1">
              Password for all demo accounts: <span className="font-mono">Demo@12345</span>
            </p>
            <p className="mt-1 font-mono">
              resident01@cedarheights.demo
              <br />
              desk@cedarheights.demo
              <br />
              runner1@cedarheights.demo
              <br />
              admin@cedarheights.demo
            </p>
          </div>
          <p className="mt-6 text-xs">
            <Link href="/" className="text-forest underline underline-offset-2">
              ← Back to the home page
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
