"use client";

import { useEffect, useState } from "react";

type Props = {
  plan: "single" | "family-5";
  label: string;
  soonLabel: string;
};

type Ready = "unknown" | "ready" | "unavailable";

/**
 * The checkout control keeps its data-shipsite-checkout / data-product hooks
 * in both states. Until GET /api/pay/status reports the payment keys and this
 * plan's product bound, the control is a "coming soon" notice, never a link
 * that would land a visitor on a raw error.
 */
export function CheckoutGate({ plan, label, soonLabel }: Props) {
  const [ready, setReady] = useState<Ready>("unknown");

  useEffect(() => {
    let alive = true;
    fetch("/api/pay/status", { headers: { Accept: "application/json" } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { keysBound?: boolean; products?: Record<string, string | null> } | null) => {
        if (!alive) return;
        const ok = Boolean(
          data?.keysBound && data?.products && typeof data.products[plan] === "string" && data.products[plan],
        );
        setReady(ok ? "ready" : "unavailable");
      })
      .catch(() => {
        if (alive) setReady("unavailable");
      });
    return () => {
      alive = false;
    };
  }, [plan]);

  if (ready === "ready") {
    return (
      <a href={`/api/pay/checkout?plan=${plan}`} data-shipsite-checkout data-product={plan} data-shipsite-cta className="plan-cta">
        {label}
      </a>
    );
  }
  return (
    <span
      className="plan-cta plan-cta-soon"
      data-shipsite-checkout
      data-product={plan}
      data-shipsite-cta
      data-checkout-ready={ready === "unavailable" ? "false" : "unknown"}
      role="status"
    >
      {soonLabel}
    </span>
  );
}

/** Plain-words notice for visitors the checkout route redirects back with ?checkout=unavailable. */
export function CheckoutNotice() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get("checkout") === "unavailable") setShow(true);
    } catch {}
  }, []);
  if (!show) return null;
  return (
    <p className="review-note" role="alert">
      Checkout is not open yet, so that button did not start a payment and nothing was charged. The free partial
      preview on the <a href="/#tool">letter builder</a> still works, and this page&apos;s export plans become
      available as soon as payment goes live.
    </p>
  );
}
