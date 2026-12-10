import Link from "next/link";

export const metadata = { title: "Not allowed · ParcelSlot" };

export default function ForbiddenPage() {
  return (
    <main className="mx-auto max-w-md px-6 py-24">
      <h1 className="text-xl font-semibold">You don&apos;t have access to that page</h1>
      <p className="mt-2 text-sm text-muted">
        Your account&apos;s role doesn&apos;t include this area.
      </p>
      <Link
        href="/home"
        className="mt-6 inline-flex min-h-11 items-center rounded-md bg-forest px-4 text-sm font-medium text-white hover:bg-forest-dark"
      >
        Go to my area
      </Link>
    </main>
  );
}
