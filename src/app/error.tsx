"use client";

import { ErrorState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-6 py-24">
      <ErrorState
        title="Something went wrong"
        action={
          <Button type="button" variant="secondary" onClick={reset}>
            Try again
          </Button>
        }
      >
        We could not load this page. Your data has not been changed.
      </ErrorState>
    </main>
  );
}
