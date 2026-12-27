"use client";

import { useState } from "react";

export function ContactForm() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const message = String(data.get("message") || "").trim();
    const email = String(data.get("email") || "").trim();
    const name = String(data.get("name") || "").trim();
    if (!email || !message) {
      setStatus("Please enter your email address and message so we can reply.");
      return;
    }
    setBusy(true);
    setStatus("Sending your message…");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name, message, subject: name ? `From ${name}` : "Letter builder support" }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && (body.ok || body.stored || body.id)) {
        setStatus("Your message has been stored and received. We will reply to the email address you gave.");
        form.reset();
      } else {
        setStatus("Your message could not be stored right now. Please try again in a moment.");
      }
    } catch {
      setStatus("We could not reach the server. Check your connection and try again — your text is still above.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="contact-form-card">
      <form className="contact-form" data-shipsite-contact onSubmit={onSubmit}>
        <label htmlFor="contact-name">
          Your name (optional)
          <input id="contact-name" name="name" type="text" autoComplete="name" />
        </label>
        <label htmlFor="contact-email">
          Email for our reply
          <input id="contact-email" name="email" type="email" autoComplete="email" required />
        </label>
        <label htmlFor="contact-message">
          What happened, or what would you like to ask?
          <textarea id="contact-message" name="message" rows={5} required placeholder="Tell us the scenario you are writing for, or the error you saw. Please do not include passport numbers or sensitive case documents." />
        </label>
        <button type="submit" disabled={busy}>{busy ? "Sending…" : "Send message"}</button>
        <p data-shipsite-status role="status" aria-live="polite" className="form-status">{status}</p>
      </form>
    </div>
  );
}
