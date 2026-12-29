"use client";

import { FAMILY_SAMPLE_EVENT } from "@/lib/letter-engine";

export function LoadFamilySampleButton({ label }: { label: string }) {
  function handleClick() {
    window.dispatchEvent(new CustomEvent(FAMILY_SAMPLE_EVENT));
    const target = document.getElementById("tool") ?? document.getElementById("letter-builder");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.location.hash = "tool";
    }
  }

  return (
    <button type="button" className="ss-primary primary" onClick={handleClick}>
      {label}
    </button>
  );
}
