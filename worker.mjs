import { handleShipsiteAuth } from "./lib/shipsite-auth.mjs";
import { handleShipsiteRelay } from "./lib/shipsite-relay.mjs";
import siteConfig from "./lib/site-config.json";
import { verifyWebhook } from "@waffo/pancake-ts";
import { WAFFO_TIERS, BUYER_COOKIE, LAST_ORDER_COOKIE, cookieString, parseCookies, buyerKeyFromRequest, createD1Store, resolveTier, inspectProviderOrder, verifiedReturnOrigin, reconcileOrder } from "./lib/waffo-orders.mjs";
import { createWaffoProvider } from "./lib/waffo-provider.mjs";
// CSP script-src (CSP_SCRIPT_SRC wrangler var):
//   unset / anything else -> no script-src of either kind (the default). The
//                            enforced header still carries base-uri,
//                            object-src, frame-src, frame-ancestors and
//                            form-action on every response.
//   "enforce"             -> script-src joins the enforced header, by an
//                            explicit per-site decision.
// The default used to be Content-Security-Policy-Report-Only with no report
// endpoint: it enforced nothing, reported nowhere, and every browser logged a
// console error about it on every page, which the QA tester reported as the
// site's defect (Mashup Creator run_0a7bd2d5-2e9-infra-qa, 2026-11-14).
// Enforcing by default is not safe yet: the sites' ad and analytics tags load
// scripts the allowlist cannot foresee, and a blocked script is a broken tool
// or lost revenue that nothing on the page reports.
// The enforce allowlist comes from dist/__shipsite/csp.json (written by the
// postbuild generate-csp-manifest.mjs): per-route sha256 hashes for inline
// scripts plus the sanctioned external script hosts, with 'wasm-unsafe-eval'
// and blob: for the in-browser tools (WebAssembly decoders, blob-URL workers
// and audio worklets). A missing manifest or an unmapped route fails open: no
// script-src is sent for that response, with a console note so the gap is
// observable.
const cspManifestCache = new WeakMap();

// The site's analytics report through its own Content-Security-Policy. A
// feature that reaches another host (sign-in, payments, a model download)
// adds that host to the header's connect-src or script-src; the measurement
// hosts stay beside it, whatever else the header names. Pitch Changer
// (2026-12-10): the build that turned sign-in on wrote `connect-src 'self'`
// plus Google's sign-in hosts, and every GA4 and Plausible hit was refused
// while the page still carried both tags. withMeasurementHosts runs on the
// final header, so the header can grow anywhere above it. A directive the
// header leaves out allows everything already; with default-src only, the
// directive is spelled out from it. Must stay a superset of what
// shared/measurement-csp.ts reads on the live page.
const MEASUREMENT_SCRIPT_HOSTS = [
  "https://www.googletagmanager.com", "https://*.googletagmanager.com",
  "https://www.google-analytics.com", "https://*.google-analytics.com",
  "https://www.clarity.ms", "https://*.clarity.ms",
  "https://static.cloudflareinsights.com",
  "https://plausible.io", "https://plausible.shipsolo.io",
];
const MEASUREMENT_CONNECT_HOSTS = [
  ...MEASUREMENT_SCRIPT_HOSTS,
  "https://*.analytics.google.com", "https://www.google.com",
  "https://cloudflareinsights.com",
];

/** `policy` with the measurement hosts (plus `extraHosts`: the site's own Plausible and ad hosts from csp.json) in its connect-src and script-src. */
export function withMeasurementHosts(policy, extraHosts = []) {
  const parts = String(policy ?? "").split(";").map((part) => part.trim()).filter(Boolean);
  const named = (name) => parts.findIndex((part) => part.split(/\s+/)[0].toLowerCase() === name);
  const fallback = named("default-src");
  for (const [directive, hosts] of [["connect-src", MEASUREMENT_CONNECT_HOSTS], ["script-src", MEASUREMENT_SCRIPT_HOSTS]]) {
    let at = named(directive);
    if (at < 0) {
      if (fallback < 0) continue;
      parts.push(`${directive} ${parts[fallback].split(/\s+/).slice(1).join(" ")}`.trim());
      at = parts.length - 1;
    }
    const [name, ...sources] = parts[at].split(/\s+/);
    const kept = sources.filter((source) => source.toLowerCase() !== "'none'");
    const have = new Set(kept.map((source) => source.toLowerCase()));
    const added = [...hosts, ...extraHosts.filter((host) => /^https:\/\/[a-z0-9*.-]+$/i.test(String(host)))].filter((host) => !have.has(host.toLowerCase()) && have.add(host.toLowerCase()));
    if (!added.length && kept.length === sources.length) continue;
    parts[at] = [name, ...(kept.length || added.length ? [...kept, ...added] : ["'none'"])].join(" ");
  }
  return parts.join("; ");
}

function loadCspManifest(env, requestUrl) {
  let cached = cspManifestCache.get(env.ASSETS);
  if (!cached) {
    cached = env.ASSETS.fetch(new URL("/__shipsite/csp.json", requestUrl))
      .then(async (response) => {
        if (!response.ok) throw new Error(`status_${response.status}`);
        const manifest = await response.json();
        if (!manifest || typeof manifest !== "object" || typeof manifest.routes !== "object" || manifest.routes === null) {
          throw new Error("malformed_manifest");
        }
        return manifest;
      })
      .catch((error) => {
        console.warn(`csp-manifest-unavailable: withholding script-src (fail-open): ${error?.message ?? error}`);
        return null;
      });
    cspManifestCache.set(env.ASSETS, cached);
  }
  return cached;
}

// Request pathname -> manifest route key. Must stay behavior-identical to
// routeKeyForDistPath in scripts/generate-csp-manifest.mjs.
export function cspRouteKey(pathname) {
  let path = pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}

// huggingface.co answers a model download whose Referer is a *.workers.dev
// page with a 404 and no CORS header, while the same request with no Referer,
// or with a custom-domain or pages.dev Referer, gets its CDN redirect and
// Access-Control-Allow-Origin (measured 2026-11-17). Under
// strict-origin-when-cross-origin every preview's on-device model failed to
// load and the tool fell back silently (Mashup Creator HTDemucs). A page on
// workers.dev (previews, dev Workers, a site with no domain yet) therefore
// sends no Referer off its own origin; a site on its own domain keeps the
// default policy, so ad networks, partners' referral reports and API keys
// restricted by referrer still see where the visitor came from. Must stay
// behavior-identical to referrerPolicyFor in worker.backend.mjs.
export function referrerPolicyFor(requestUrl) {
  let host = "";
  try { host = new URL(requestUrl).hostname.toLowerCase(); } catch { /* unparsable: strictest */ return "same-origin"; }
  return host === "workers.dev" || host.endsWith(".workers.dev") ? "same-origin" : "strict-origin-when-cross-origin";
}

// Search hygiene the asset layer leaves out (claude-seo audit of Beat Maker,
// 2026-11-18). Must stay behavior-identical to the same functions in
// worker.backend.mjs.
// - A visitor or crawler on plain http is sent to https once, permanently.
//   HSTS only works after a first https visit, and http answered 200, so
//   every page also existed at a second, insecure URL. Local hosts
//   (wrangler dev, the local stack) keep http.
export function httpsRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || /^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  url.protocol = "https:";
  return url.toString();
}

// - A page or crawler request is moved with 301. Any other method (a
//   webhook or form POST sent to http) gets 308, because a 301 lets the
//   client resend it as a GET without its body.
export function httpsRedirectStatus(method) {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

// - The asset layer's trailing-slash redirect (/pricing -> /pricing/) is a
//   307, which says "temporary"; the slash URL is the canonical one for
//   good, so the redirect says so (308 keeps the method like 307 does).
export function permanentRedirectStatus(status) {
  return status === 307 ? 308 : status;
}

// - Next's hashed build output (/_next/static/), and the platform files
//   emit-static-assets.mjs names by their hash (/__shipsite/static/), never
//   change under their name, yet they were served max-age=0, so every page
//   view re-checked every script and stylesheet. Hashed files are cached for
//   a year, on a 304 too, since a revalidation answer replaces the cached
//   headers.
export function cacheControlFor(pathname, status) {
  return (status === 200 || status === 304) && (pathname.startsWith("/_next/static/") || pathname.startsWith("/__shipsite/static/")) ? "public, max-age=31536000, immutable" : null;
}

export function publicHostRedirect(request, env) {
  if (env.SHIPSITE_ENVIRONMENT !== "production" || !["GET", "HEAD"].includes(request.method)) return null;
  const url = new URL(request.url);
  let site;
  try { site = new URL(env.NEXT_PUBLIC_SITE_URL); } catch { return null; }
  if (site.protocol !== "https:" || site.port || site.pathname !== "/" || url.port || url.protocol !== "https:" ||
      !site.hostname.includes(".") || /(?:^|\.)(?:workers\.dev|pages\.dev|localhost)$/.test(site.hostname)) return null;
  const twin = site.hostname.startsWith("www.") ? site.hostname.slice(4) : "www." + site.hostname;
  if (url.hostname !== twin || !/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$|^\/(?:robots\.txt|sitemap\.xml)$/i.test(url.pathname) ||
      /\/(?:api|auth|oauth|callback|login|logout|sign-?in|sign-?up|account|billing|checkout|pay|payment|webhook|admin)(?:\/|$)/i.test(url.pathname) ||
      /(?:^|[?&])(?:code|token|state|session_id)=/i.test(url.search)) return null;
  url.hostname = site.hostname;
  return url.href;
}

// Keep only public content-addressed styles at the edge. Never substitute a
// different version for a replay, or cache the HTML of a missing asset.
async function retainedStyle(request, response, env, ctx) {
  const url = new URL(request.url);
  if (env.SHIPSITE_ENVIRONMENT !== "production" || request.method !== "GET" || url.search ||
      request.headers.has("Authorization") || request.headers.has("Range") ||
      !/^\/(?:_next\/static\/(?:chunks|css)|__shipsite\/static)\/(?:recipe\.)?[a-z0-9_-]{8,}\.css$/i.test(url.pathname)) return response;
  try {
    const cache = globalThis.caches?.default;
    if (!cache) return response;
    if (response.status === 404) {
      const old = await cache.match(url.href);
      if (old?.status === 200 && old.headers.get("X-Shipsite-Style") === "1" && /^text\/css\b/i.test(old.headers.get("Content-Type"))) return old;
    }
    if (ctx?.waitUntil && response.status === 200 && /^text\/css\b/i.test(response.headers.get("Content-Type")) &&
        !response.headers.has("Set-Cookie") && !/private|no-store/i.test(response.headers.get("Cache-Control"))) {
      const copy = new Response(response.clone().body, { headers: {
        "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=2592000, immutable", "X-Shipsite-Style": "1",
      } });
      ctx.waitUntil(cache.put(url.href, copy).catch(() => {}));
    }
  } catch { /* Cache availability never blocks asset delivery. */ }
  return response;
}


const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };
function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}
const SERVER_ONLY_EVENTS = new Set([
  "purchase", "refund", "paid_task", "checkout_started", "checkout_completed", "checkout_expired", "payment_failed",
]);
const AGGREGATE_BLOCKED_PROPS = new Set([
  "attempt_id", "checkout_id", "checkoutId", "checkout_reference", "checkoutReference", "session_id", "sessionId",
  "order_id", "ref", "sfr",
]);
const AGGREGATE_MODE = (siteConfig?.runtimePrivacy?.analytics || "aggregate") !== "session";
const eventRateBuckets = new Map();

function cleanEventPath(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value.startsWith("/")) return "/";
  return (value.split("#")[0].split("?")[0] || "/").slice(0, 200);
}

function cleanEventProps(raw, isProbe) {
  const out = {};
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const [key, value] of Object.entries(raw)) {
      if (Object.keys(out).length >= 24) break;
      if (!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(key)) continue;
      if (AGGREGATE_MODE && AGGREGATE_BLOCKED_PROPS.has(key)) continue;
      if (key === "utm_content") {
        if (raw.entrance === true && typeof value === "string") out.utm_content = value.slice(0, 120);
        continue;
      }
      if (typeof value === "string") out[key] = value.slice(0, 120);
      else if (typeof value === "number" && Number.isFinite(value)) out[key] = value;
      else if (typeof value === "boolean") out[key] = value;
    }
    if (typeof out.referrer === "string" && out.referrer) {
      try { const u = new URL(out.referrer); out.referrer = (u.origin + u.pathname).slice(0, 120); } catch {}
    }
  }
  if (isProbe) out.probe = 1;
  return out;
}


// --- Session fallbacks and shared Stripe fulfillment -------------------------
function wantsJsonStrict(request) {
  const accept = (request.headers.get("accept") || "").toLowerCase();
  if (accept.includes("application/json")) return true;
  if ((request.headers.get("x-requested-with") || "").toLowerCase() === "fetch") return true;
  if ((request.headers.get("sec-fetch-mode") || "").toLowerCase() === "cors") return true;
  if ((request.headers.get("content-type") || "").toLowerCase().includes("application/json")) return true;
  return false;
}

function sessionJson(body, status = 200, extraHeaders) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...(extraHeaders || {}),
  });
  return new Response(JSON.stringify(body), { status, headers });
}

async function handleSessionMe(request, env) {
  const token = readSessionToken(request);
  if (!token || token.length < 6 || token.length > 256 || !env.DB) {
    return sessionJson({ signedIn: false }, 401);
  }
  try {
    const tokenHash = await sha256HexText(token);
    let row = null;
    try {
      row = await env.DB.prepare("SELECT id, user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash=? LIMIT 1").bind(tokenHash).first();
    } catch {
      row = await env.DB.prepare("SELECT id, user_sub, user_email, expires_at FROM sessions WHERE token_hash=? LIMIT 1").bind(tokenHash).first();
    }
    if (!row) return sessionJson({ signedIn: false }, 401);
    const rawExp = row.expires_at;
    let expMs = typeof rawExp === "number" ? rawExp : Date.parse(String(rawExp || ""));
    if (typeof rawExp === "number" && expMs < 1e12) expMs *= 1000;
    if (!Number.isFinite(expMs) || expMs <= Date.now()) return sessionJson({ signedIn: false }, 401);

    let name = null, picture = null;
    if (row.user_sub) {
      for (const table of ["shipsite_identities", "shipsite_auth_identities", "shipsite_bridge_identities"]) {
        try {
          const identity = await env.DB.prepare(`SELECT name, picture FROM ${table} WHERE user_sub=? LIMIT 1`).bind(row.user_sub).first();
          if (identity) { name = identity.name || null; picture = identity.picture || null; break; }
        } catch {}
      }
    }
    let plan = "free", subscription = false;
    try {
      const p = await env.DB.prepare("SELECT tier FROM shipsite_plans WHERE client_ref=? AND status='active' ORDER BY current_period_end DESC LIMIT 1").bind(row.id).first();
      if (p && typeof p.tier === "string" && p.tier && p.tier !== "free") { plan = p.tier; subscription = true; }
    } catch {}
    return sessionJson({ signedIn: true, user: { email: row.user_email || "", name, picture }, plan, subscription }, 200);
  } catch {
    return sessionJson({ signedIn: false }, 401);
  }
}

async function handleSessionLogout(request, env) {
  const token = readSessionToken(request);
  if (token && env.DB) {
    try {
      const tokenHash = await sha256HexText(token);
      try {
        await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash=?").bind(tokenHash).run();
      } catch {
        await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(tokenHash).run();
      }
    } catch {}
  }
  const headers = new Headers({ "Cache-Control": "no-store", Pragma: "no-cache" });
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  headers.append("Set-Cookie", `shipsite_session=; Path=/; Max-Age=0${secure}; HttpOnly; SameSite=Lax`);
  headers.append("Set-Cookie", `shipsite_session_hint=; Path=/; Max-Age=0${secure}; SameSite=Lax`);
  if (wantsJsonStrict(request)) {
    headers.set("Content-Type", "application/json; charset=utf-8");
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  }
  headers.set("Location", new URL(request.url).origin + "/");
  return new Response(null, { status: 303, headers });
}

// Fallback only: runs when handleShipsiteAuth returned null (broker unbound).
// Never creates a session and never falls back on a broker error.
function directGoogleFallback(request, env, path) {
  const origin = new URL(request.url).origin;
  if (path === "/api/auth/config") {
    return sessionJson({ sign_in_ready: false, unified_broker: false, error: "google_auth_not_configured" }, 200);
  }
  if (wantsJsonStrict(request)) {
    return sessionJson({ error: "google_auth_not_configured" }, 409);
  }
  return new Response(null, {
    status: 302,
    headers: { Location: origin + "/?sign_in=google_auth_not_configured", "Cache-Control": "no-store" },
  });
}

const APPROVED_ONE_TIME_PLANS = {"single":{"amountCents":990,"credits":1},"family-5":{"amountCents":1990,"credits":5}};

// ---- Waffo payments (live one-time checkout, /api/pay/*) --------------------
// Adapter + domain logic live in lib/waffo-provider.mjs / lib/waffo-orders.mjs;
// these helpers wire them to the Worker env. Offline tests (scripts/offline-waffo.mjs)
// run the same paths with a mock provider and isolated storage.

function payModeFor(env) {
  return env.SHIPSITE_ENVIRONMENT === "production" ? "live" : "test";
}

function payProvider(env) {
  return createWaffoProvider({
    merchantId: env.PAYMENT_MERCHANT_ID,
    privateKey: env.PAYMENT_PRIVATE_KEY,
    mode: payModeFor(env),
  });
}

function payProductFor(env, tierId) {
  return tierId === "single" ? env.WAFFO_PRODUCT_SINGLE
    : tierId === "family-5" ? env.WAFFO_PRODUCT_FAMILY_5
    : null;
}

function payConfig(env) {
  return { storeId: env.WAFFO_STORE_ID, projectId: env.SHIPSITE_PROJECT_ID };
}

function payJson(body, status = 200, setCookie = null) {
  const headers = { ...JSON_HEADERS };
  if (setCookie) headers["Set-Cookie"] = setCookie;
  return new Response(JSON.stringify(body), { status, headers });
}

// A checkout failure reached by a visitor clicking a link must give a page,
// never a raw JSON error. Browser navigations are redirected to a plain-words
// notice on /pricing/; the page's own fetch calls keep the JSON answer.
function payError(request, url, body, status) {
  const accept = request.headers.get("accept") || "";
  const navigate = request.headers.get("sec-fetch-mode") === "navigate" || accept.includes("text/html");
  if (request.method === "GET" && navigate) {
    return Response.redirect(`${url.origin}/pricing/?checkout=unavailable`, 303);
  }
  return payJson(body, status);
}

async function payCheckout(request, env) {
  const url = new URL(request.url);
  if (siteConfig.publicSalesAllowed !== true) return payError(request, url, { ok: false, error: "sales_closed" }, 403);
  const provider = payProvider(env);
  if (!provider || !env.WAFFO_STORE_ID || !env.SHIPSITE_PROJECT_ID || !env.DB) {
    return payError(request, url, { ok: false, error: "api_key_missing" }, 503);
  }
  let raw = {};
  if (request.method === "GET") {
    raw = { plan: url.searchParams.get("plan"), amountCents: url.searchParams.get("amountCents") };
  } else {
    try { raw = await request.json(); } catch { raw = {}; }
  }
  const tier = resolveTier({ tierId: raw.plan, amountCents: raw.amountCents, amountRequired: true });
  if (!tier.ok) return payError(request, url, { ok: false, error: tier.code }, tier.status);
  const productId = payProductFor(env, tier.tier.tierId);
  if (!productId) return payError(request, url, { ok: false, error: "product_not_mapped" }, 503);

  // Bind the order to a stable buyer session before the redirect.
  let token = parseCookies(request.headers.get("cookie"))[BUYER_COOKIE];
  if (!token) {
    token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
  }
  const buyerKey = "bs_" + await sha256HexText(token);
  const orderId = "wo_" + crypto.randomUUID();
  const merchantReference = `waffo_${env.SHIPSITE_PROJECT_ID}_${tier.tier.tierId}_${orderId}`;
  const now = Date.now();
  const store = createD1Store(env.DB);
  await store.insertOrder({
    order_id: orderId,
    merchant_reference: merchantReference,
    buyer_key: buyerKey,
    session_id: null,
    user_id: null,
    project_id: env.SHIPSITE_PROJECT_ID,
    store_id: env.WAFFO_STORE_ID,
    mode: payModeFor(env),
    tier_id: tier.tier.tierId,
    credits: tier.tier.credits,
    period: "one-time",
    amount_cents: tier.tier.amountCents,
    currency: tier.tier.currency,
    status: "pending",
    created_at: now,
    updated_at: now,
  });

  const origin = verifiedReturnOrigin(request, env);
  let session;
  try {
    session = await provider.createCheckoutSession({
      productId,
      currency: tier.tier.currency,
      merchantReference,
      metadata: {
        shipsite_project_id: env.SHIPSITE_PROJECT_ID,
        shipsite_tier_id: tier.tier.tierId,
      },
      successUrl: `${origin}/api/pay/return?ref=${encodeURIComponent(merchantReference)}`,
      cancelUrl: `${origin}/pricing/`,
    });
  } catch (err) {
    await store.updateOrder(orderId, { status: "checkout_failed", updated_at: Date.now() });
    return payError(request, url, { ok: false, error: "checkout_failed" }, 502);
  }
  await store.updateOrder(orderId, {
    provider_session_id: session.sessionId || null,
    checkout_url: session.checkoutUrl,
    updated_at: Date.now(),
  });
  const setCookie = cookieString(BUYER_COOKIE, token, { maxAge: 60 * 60 * 24 * 180, secure: true });
  if (request.method === "GET") {
    return new Response(null, { status: 303, headers: { Location: session.checkoutUrl, "Set-Cookie": setCookie } });
  }
  return payJson({ ok: true, checkoutUrl: session.checkoutUrl, orderId }, 200, setCookie);
}

async function payReturn(request, env) {
  const url = new URL(request.url);
  const origin = verifiedReturnOrigin(request, env);
  const ref = url.searchParams.get("ref");
  if (!ref || !env.DB) return new Response(null, { status: 303, headers: { Location: `${origin}/pricing/` } });
  const store = createD1Store(env.DB);
  const order = await store.getOrderByMerchantRef(ref);
  const buyerKey = await buyerKeyFromRequest(request);
  if (!order || !buyerKey || order.buyer_key !== buyerKey) {
    return new Response(null, { status: 303, headers: { Location: `${origin}/pricing/` } });
  }
  const provider = payProvider(env);
  if (provider) {
    try {
      await reconcileOrder({ store, provider, order, config: payConfig(env) });
    } catch (err) {
      // Leave the order ungranted; the signed webhook reconciles it later.
    }
  }
  return new Response(null, { status: 303, headers: { Location: `${origin}/pricing/?checkout=done` } });
}

async function payEntitlement(request, env) {
  const buyerKey = env.DB ? await buyerKeyFromRequest(request) : null;
  if (!buyerKey) return payJson({ ok: true, credits: 0, activeTier: null });
  const store = createD1Store(env.DB);
  const ent = await store.getEntitlement(buyerKey);
  return payJson({ ok: true, credits: ent?.credits ?? 0, activeTier: ent?.active_tier ?? null });
}

async function payWebhook(request, env) {
  const raw = await request.text();
  const sig = request.headers.get("x-waffo-signature") || request.headers.get("waffo-signature") || "";
  let event;
  try {
    event = verifyWebhook(raw, sig, { environment: payModeFor(env) === "live" ? "prod" : "test" });
  } catch (err) {
    return payJson({ ok: false, error: "invalid_signature" }, 401);
  }
  const type = String(event?.type || event?.eventType || "");
  const data = event?.data || event?.payload || {};
  // Acknowledge unrelated notifications (subscriptions, store events) without side effects.
  const relevant = type === "checkout.completed" || type === "order.completed" || type === "refund.completed" || type === "refund.succeeded";
  if (!relevant || !env.DB) return payJson({ ok: true });
  const store = createD1Store(env.DB);
  const sessionId = data.sessionId || data.checkoutSessionId || null;
  const providerOrderId = data.orderId || data.onetimeOrderId || null;
  let order = sessionId ? await store.getOrderByProviderSession(sessionId) : null;
  if (!order && providerOrderId) {
    order = await store.getOrderByProviderOrderId(env.WAFFO_STORE_ID, payModeFor(env), providerOrderId);
  }
  // No local order: acknowledge; never infer the buyer from a pending row.
  if (!order) return payJson({ ok: true, unmatched: true });
  const provider = payProvider(env);
  if (!provider) return payJson({ ok: true });
  try {
    await reconcileOrder({ store, provider, order, config: payConfig(env) });
  } catch (err) {
    return payJson({ ok: false, error: "reconcile_failed" }, 500);
  }
  return payJson({ ok: true });
}

async function ensureStripeDedupeTable(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS shipsite_stripe_events (
    event_id TEXT PRIMARY KEY,
    order_key TEXT NOT NULL,
    event_type TEXT NOT NULL,
    granted INTEGER NOT NULL DEFAULT 0,
    created_at_ms INTEGER NOT NULL
  )`).run();
}

// Shared Stripe fulfillment for an ALREADY VERIFIED Stripe event (relay calls
// this after HMAC verification). Never checks Stripe-Signature or
// OWNER_RELAY_SECRET here. Dedupes by Stripe event id and business order key,
// verifies project tag, paid status, one-time period, currency and amount,
// and never grants access while public sales are disabled.
export async function fulfillStripeEvent(event, env) {
  if (!event || typeof event !== "object" || !env?.DB) return false;
  const type = String(event.type || "");
  const projectId = env.SHIPSITE_PROJECT_ID || "prj_e3615f2b-8e7";

  if (type !== "checkout.session.completed" && type !== "checkout.session.async_payment_succeeded") {
    await ensureStripeDedupeTable(env.DB);
    await env.DB.prepare("INSERT OR IGNORE INTO shipsite_stripe_events (event_id,order_key,event_type,granted,created_at_ms) VALUES (?,?,?,?,?)")
      .bind(String(event.id || crypto.randomUUID()), "", type, 0, Date.now()).run();
    return { received: true, ignored: true };
  }

  const session = event.data?.object;
  if (!session || typeof session !== "object" || typeof session.id !== "string" || !session.id) return false;
  if (session.object !== undefined && session.object !== "checkout.session") return false;
  if (session.livemode !== undefined && event.livemode !== undefined && session.livemode !== event.livemode) return false;
  const metadata = session.metadata && typeof session.metadata === "object" ? session.metadata : {};
  const taggedProject = metadata.shipsite_project_id;
  if (taggedProject != null && taggedProject !== "" && String(taggedProject) !== projectId) return false;

  if (session.payment_status === "unpaid" || session.payment_status === "pending") {
    return { received: true, pending: true };
  }
  if (session.payment_status !== "paid") return false;

  const tierId = String(metadata.shipsite_tier_id || metadata.tier_id || metadata.plan || "");
  const approved = APPROVED_ONE_TIME_PLANS[tierId];
  if (!approved) return false; // unknown_plan

  if (session.mode !== undefined && session.mode !== "payment") return false; // wrong_interval (no subscriptions)
  for (const key of ["interval", "billing_period", "period"]) {
    const val = metadata[key];
    if (val != null && val !== "" && !["once", "one_time", "payment"].includes(String(val))) return false;
  }

  if (typeof session.amount_total !== "number" || !Number.isFinite(session.amount_total)) return false; // missing_price
  if (String(session.currency || "").toLowerCase() !== "usd" || session.amount_total !== approved.amountCents) return false;

  const orderKey = String(metadata.order_id || metadata.shipsite_order_id || session.client_reference_id || session.id || "");
  if (!orderKey) return false;
  const buyerKey = String(metadata.user_sub || metadata.buyer_id || session.customer_email || session.customer_details?.email || orderKey);

  await ensureStripeDedupeTable(env.DB);
  const seen = await env.DB.prepare("SELECT event_id FROM shipsite_stripe_events WHERE event_id=? LIMIT 1").bind(String(event.id || "")).first();
  if (seen) return { received: true, duplicate: true };
  const grantedBefore = await env.DB.prepare("SELECT event_id FROM shipsite_stripe_events WHERE order_key=? AND granted=1 LIMIT 1").bind(orderKey).first();
  if (grantedBefore) {
    await env.DB.prepare("INSERT OR IGNORE INTO shipsite_stripe_events (event_id,order_key,event_type,granted,created_at_ms) VALUES (?,?,?,?,?)")
      .bind(String(event.id || crypto.randomUUID()), orderKey, type, 0, Date.now()).run();
    return { received: true, duplicate: true };
  }

  // Sales are closed on this site (publicSalesAllowed=false): record the
  // dedupe receipt only and never mint credits from a disabled channel.
  if (siteConfig?.publicSalesAllowed !== true) {
    await env.DB.prepare("INSERT OR IGNORE INTO shipsite_stripe_events (event_id,order_key,event_type,granted,created_at_ms) VALUES (?,?,?,?,?)")
      .bind(String(event.id || crypto.randomUUID()), orderKey, type, 0, Date.now()).run();
    return { received: true, granted: false, salesClosed: true };
  }

  const now = Date.now();
  const stmts = [
    env.DB.prepare("INSERT OR IGNORE INTO export_credits (id,buyer_id,order_id,credits_total,credits_remaining,created_at) VALUES (?,?,?,?,?,?)")
      .bind(crypto.randomUUID(), buyerKey, orderKey, approved.credits, approved.credits, now),
    env.DB.prepare("INSERT OR IGNORE INTO shipsite_stripe_events (event_id,order_key,event_type,granted,created_at_ms) VALUES (?,?,?,?,?)")
      .bind(String(event.id || crypto.randomUUID()), orderKey, type, 1, now),
  ];
  if (typeof env.DB.batch === "function") {
    await env.DB.batch(stmts);
  } else {
    for (const s of stmts) await s.run();
  }
  return { received: true, granted: true };
}

function withApiSecurityHeaders(response, env) {
  const headers = new Headers(response.headers);
  if (!headers.has("X-Content-Type-Options")) headers.set("X-Content-Type-Options", "nosniff");
  if (env?.SHIPSITE_ENVIRONMENT !== "production") headers.set("X-Robots-Tag", "noindex, nofollow");
  if (!headers.has("Strict-Transport-Security")) headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  if (path === "/api/auth/me" && (request.method === "GET" || request.method === "HEAD")) {
    // Fallback session reader for the platform auth module's shipsite_sessions
    // table, served only when handleShipsiteAuth returned null (broker unbound).
    return handleSessionMe(request, env);
  }
  if (path === "/api/auth/logout") {
    return handleSessionLogout(request, env);
  }
  if (path === "/api/auth/config" || path === "/api/auth/google/start" || path === "/api/auth/google/callback") {
    return directGoogleFallback(request, env, path);
  }
  if (path.startsWith("/api/auth/")) return jsonResponse({ error: "not_found" }, 404);
  if (path === "/api/pay/status") {
    const mode = env.SHIPSITE_ENVIRONMENT === "production" ? "live" : "test";
    const keysBound = Boolean(env.PAYMENT_MERCHANT_ID && env.PAYMENT_PRIVATE_KEY);
    return jsonResponse({
      keysBound,
      mode: keysBound ? mode : "setup",
      project: env.SHIPSITE_PROJECT_ID,
      products: {
        "single": env.WAFFO_PRODUCT_SINGLE || null,
        "family-5": env.WAFFO_PRODUCT_FAMILY_5 || null,
      },
    });
  }
  if ((path === "/api/contact" || path === "/api/_site/contact") && request.method === "POST") {
    let body;
    try { body = await request.json(); } catch { return jsonResponse({ error: "invalid_json" }, 400); }
    const email = String(body?.email || "").trim().slice(0, 320);
    const name = String(body?.name || "").trim().slice(0, 200);
    const message = String(body?.message || "").trim();
    if (message.length < 1 || message.length > 5000 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return jsonResponse({ error: "invalid_input" }, 400);
    }
    if (!env.DB) return jsonResponse({ error: "database_not_bound" }, 503);
    let pathName = "/contact/";
    if (typeof body?.path === "string" && body.path.startsWith("/")) pathName = body.path.slice(0, 200);
    else if (request.headers.get("referer")) {
      try { pathName = new URL(request.headers.get("referer")).pathname || "/contact/"; } catch {}
    }
    const id = "msg_" + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    try {
      const result = await env.DB.prepare(
        "INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)"
      ).bind(id, pathName, JSON.stringify({ name, email, message }), Date.now()).run();
      if (!result || result.meta?.changes !== 1) return jsonResponse({ error: "storage_failed" }, 500);
    } catch (err) {
      return jsonResponse({ error: "storage_failed", detail: String(err?.message || err).slice(0, 120) }, 500);
    }
    return jsonResponse({ ok: true, stored: true, id }, 201);
  }
  if (path === "/api/_site/events" && request.method === "POST") {
    if (!env.DB) return jsonResponse({ error: "database_not_bound" }, 503);
    const rateKey = request.headers.get("x-shipsite-qa-visit") || request.headers.get("cf-connecting-ip") || "anon";
    const nowMs = Date.now();
    const bucket = eventRateBuckets.get(rateKey);
    if (!bucket || nowMs - bucket.start >= 60000) {
      if (eventRateBuckets.size > 5000) eventRateBuckets.clear();
      eventRateBuckets.set(rateKey, { start: nowMs, count: 1 });
    } else {
      bucket.count += 1;
      if (bucket.count > 600) return jsonResponse({ error: "rate_limited" }, 429);
    }
    let body;
    try { body = await request.json(); } catch { return jsonResponse({ error: "invalid_json" }, 400); }
    const list = Array.isArray(body) ? body.slice(0, 50)
      : Array.isArray(body?.events) ? body.events.slice(0, 50)
      : [body];
    const isProbe = request.headers.get("x-shipsite-probe") === "1" || Boolean(request.headers.get("x-shipsite-qa-visit"));
    for (const item of list) {
      const name = typeof item?.name === "string" ? item.name : "";
      if (SERVER_ONLY_EVENTS.has(name)) return jsonResponse({ error: "server_only_event" }, 400);
      if (!/^[a-z][a-z0-9_]{1,39}$/.test(name)) return jsonResponse({ error: "invalid_event_name" }, 400);
    }
    try {
      for (const item of list) {
        const name = item.name;
        const eventPath = cleanEventPath(item.path);
        const props = cleanEventProps(item.props, isProbe || item.props?.probe === 1);
        const sid = AGGREGATE_MODE ? "" : (typeof item.sid === "string" ? item.sid.slice(0, 64) : "");
        const id = "evt_" + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
        const result = await env.DB.prepare(
          "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(id, name, eventPath, JSON.stringify(props), new Date().toISOString(), sid).run();
        if (!result || result.meta?.changes !== 1) return jsonResponse({ error: "storage_failed" }, 500);
      }
    } catch (err) {
      return jsonResponse({ error: "storage_failed", detail: String(err?.message || err).slice(0, 120) }, 500);
    }
    return jsonResponse({ ok: true }, 202);
  }
  if (path === "/api/pay/checkout") {
    return payCheckout(request, env);
  }
  if (path === "/api/pay/return") {
    return payReturn(request, env);
  }
  if (path === "/api/pay/entitlement") {
    return payEntitlement(request, env);
  }
  if (path === "/api/pay/webhook" && request.method === "POST") {
    return payWebhook(request, env);
  }
  return jsonResponse({ error: "not_found" }, 404);
}

export default {
  async fetch(request, env, ctx) {
    const authResponse = await handleShipsiteAuth(request, env, { projectId: env.SHIPSITE_PROJECT_ID });
    if (authResponse) return withApiSecurityHeaders(authResponse, env);

    const relayResponse = await handleShipsiteRelay(request, env, {
      projectId: env.SHIPSITE_PROJECT_ID,
      fulfill: (event, e) => fulfillStripeEvent(event, e),
    });
    if (relayResponse) return withApiSecurityHeaders(relayResponse, env);

    if (new URL(request.url).pathname.startsWith("/api/")) return withApiSecurityHeaders(await handleApi(request, env, ctx), env);
    const secureUrl = httpsRedirectFor(request.url);
    if (secureUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: secureUrl, "Cache-Control": "public, max-age=3600" } });
    const canonical = publicHostRedirect(request, env);
    if (canonical) return Response.redirect(canonical, 308);
    const response = await retainedStyle(request, await env.ASSETS.fetch(request), env, ctx);
    const headers = new Headers(response.headers);
    const cacheControl = cacheControlFor(new URL(request.url).pathname, response.status);
    if (cacheControl) headers.set("Cache-Control", cacheControl);
    // The assets layer answers a miss (404) with no Content-Type header at
    // all. Paired with the nosniff header this worker always sets, firefox
    // reports any such script/style miss as `blocked due to MIME type ("")
    // mismatch` — which reads like a serving bug and buried a propagation
    // 404 behind a MIME mystery (run_2873ca24-9c0-infra, 2026-08-12). A body
    // without a declared type is served as plain text, so the block message
    // names an honest type and the 404 stays diagnosable as a 404.
    if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain; charset=utf-8");
    const preview = env.SHIPSITE_ENVIRONMENT === "preview";
    headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}; form-action 'self' https://accounts.google.com https://connect.stripe.com`);
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    headers.set("X-Content-Type-Options", "nosniff");
    if (!preview) headers.set("X-Frame-Options", "DENY");
    else headers.delete("X-Frame-Options");
    headers.set("Referrer-Policy", referrerPolicyFor(request.url));
    headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
    if (env.CF_VERSION_METADATA?.id) headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
    const enforceScriptSrc = String(env.CSP_SCRIPT_SRC ?? "").toLowerCase() === "enforce";
    if (enforceScriptSrc && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      // Unknown paths serve the exported 404 page, so its hashes are the
      // right ones for every 404 response regardless of the requested path.
      const routeKey = response.status === 404 ? "/404" : cspRouteKey(new URL(request.url).pathname);
      const hashes = manifest?.routes?.[routeKey];
      if (Array.isArray(hashes)) {
        const hosts = Array.isArray(manifest.hosts) ? manifest.hosts : [];
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval' blob:", ...hosts, ...hashes.map((hash) => `'${hash}'`)].join(" ");
        headers.set("Content-Security-Policy", `${headers.get("Content-Security-Policy")}; ${scriptSrc}; worker-src 'self' blob:`);
      } else if (manifest) {
        console.warn(`csp-route-unmapped:${routeKey} — withholding script-src (fail-open)`);
      }
    }
    const policy = headers.get("Content-Security-Policy") ?? "";
    if (/(^|;)\s*(connect-src|script-src|default-src)\s/i.test(policy) && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      headers.set("Content-Security-Policy", withMeasurementHosts(policy, Array.isArray(manifest?.hosts) ? manifest.hosts : []));
    }
    const status = permanentRedirectStatus(response.status);
    return new Response(response.body, { status, statusText: status === response.status ? response.statusText : "Permanent Redirect", headers });
  },
};
