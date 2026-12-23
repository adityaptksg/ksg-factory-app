"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Leaves a 403 page for the role's own start page. A full page load, so nothing stale is kept. */
export function ForbiddenRedirect({ employee }: { employee: boolean }) {
  const pathname = usePathname();
  const to = employee ? "/my-portal" : pathname.startsWith("/timesheet") ? "/dashboard?denied=1" : null;
  useEffect(() => {
    if (to) window.location.replace(to);
  }, [to]);
  return null;
}
