"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type NoticeState = "unavailable" | "pending" | "unverified" | "success" | null;

export function CheckoutNotice() {
  const [state, setState] = useState<NoticeState>(null);

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("checkout");
    if (value === "unavailable" || value === "pending" || value === "unverified" || value === "success") {
      setState(value);
    }
  }, []);

  if (!state) return null;

  if (state === "success") {
    return (
      <div className="review-note" role="status">
        <p>Your payment was verified. Return to the letter builder to download your clean files.</p>
        <p><Link href="/#tool">Open the letter builder</Link></p>
      </div>
    );
  }

  if (state === "pending") {
    return (
      <div className="review-note" role="status">
        <p>Your payment is still being confirmed by Waffo. Nothing has been charged twice — please check back shortly before trying again.</p>
        <p><Link href="/#tool">Back to the free builder</Link></p>
      </div>
    );
  }

  if (state === "unverified") {
    return (
      <div className="review-note" role="status">
        <p>We could not verify a completed payment for that return link, so no export credit was added. Check your account or try again from the builder.</p>
        <p><Link href="/#tool">Back to the free builder</Link></p>
      </div>
    );
  }

  return (
    <div className="review-note" role="status" data-checkout-notice="unavailable">
      <p>
        Online payment is temporarily unavailable right now, so checkout could not start. Nothing was charged to your payment method.
        You can still use the free letter builder and read the partial preview while online payment is unavailable.
      </p>
      <p><Link href="/#tool">Back to the free builder</Link></p>
    </div>
  );
}
