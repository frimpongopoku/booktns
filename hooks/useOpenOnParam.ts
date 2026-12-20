"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

// Lets another screen deep-link straight into a page's "add" form, e.g.
// /dashboard/services?new=1 opens the new-service modal on arrival. The
// mobile nav's + sheet is the caller: without this, "Add a service" would
// only land on the list and make the vendor find the button a second time.
//
// The param is stripped right away (replace, no scroll), so a refresh or a
// back-navigation doesn't pop the form open again.
export function useOpenOnParam(param: string, open: () => void): void {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const requested = searchParams.get(param) !== null;

  useEffect(() => {
    if (!requested) return;
    open();
    const rest = new URLSearchParams(searchParams.toString());
    rest.delete(param);
    const query = rest.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    // `open` is deliberately left out: callers pass an inline closure, and
    // re-running on its identity would reopen the form on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requested]);
}
