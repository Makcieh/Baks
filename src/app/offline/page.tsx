"use client";

import Link from "next/link";
import { BoxDetails } from "@/components/box-details";

// The service worker can serve this cached shell for a previously unopened box.
export default function OfflinePage() {
  const match = window.location.pathname.match(/^\/(boxes|b)\/([^/]+)$/);
  if (match) {
    const key = decodeURIComponent(match[2]);
    return match[1] === "b" ? <BoxDetails code={key} /> : <BoxDetails id={key} />;
  }
  return <Link className="btn" href="/">Return to my boxes</Link>;
}
