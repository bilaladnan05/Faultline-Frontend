import { useEffect } from "react";

/** Names the browser tab after the current page, most specific part first. */
export function usePageTitle(...parts) {
  const title = [...parts, "Faultline"].filter(Boolean).join(" · ");
  useEffect(() => {
    document.title = title;
  }, [title]);
}
