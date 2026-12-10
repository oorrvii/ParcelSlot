import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-6 py-24">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="mt-2 text-sm text-muted">That page does not exist or has moved.</p>
      <Link href="/home" className={buttonStyles("primary", "mt-6")}>
        Go to my area
      </Link>
    </main>
  );
}
