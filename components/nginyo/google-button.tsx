"use client";

import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";

/** Google asks for its own logo, unchanged, on the button (docs/05). */
export function GoogleButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="secondary" loading={pending} className="w-full">
      {pending ? null : (
        // eslint-disable-next-line @next/next/no-img-element -- a tiny static file
        <img src="/google-g.svg" alt="" className="size-5" />
      )}
      {label}
    </Button>
  );
}
