// Server-side Waffo one-time order, fulfillment and entitlement domain logic.
// Pure dependency-injected handlers so offline tests can run the real handlers
// with isolated local storage, a mock provider and network disabled.

export const WAFFO_TIERS = Object.freeze({
  "single": Object.freeze({
    tierId: "single",
    name: "Single Letter Clean Export",
    amountCents: 990,
    currency: "USD",
    interval: "one-time",
    credits: 1,
  }),
  "family-5": Object.freeze({
    tierId: "family-5",
    name: "5-Letter Pack Clean Export",
    amountCents: 1990,
    currency: "USD",
    interval: "one-time",
    credits: 5,
  }),
});

export const BUYER_COOKIE = "isl_bsession";
export const LAST_ORDER_COOKIE = "isl_last_order";
const SESSION_RE = /^[A-Za-z0-9_-]{16,128}$/;

export function parseCookies(header) {
  const out = {};
  for (const part of String(header || "").split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function cookieString(name, value, { maxAge = 2592000, secure = true } = {}) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(String(text));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function buyerKeyFromRequest(request) {
  const token = parseCookies(request.headers.get("cookie"))[BUYER_COOKIE];
  if (!token || !SESSION_RE.test(token)) return null;
  return `bs_${await sha256Hex(token)}`;
}

export function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extraHeaders },
  });
}

// ---- Storage adapters ------------------------------------------------------

const MEMORY_SCHEMA = () => ({
  orders: new Map(),
  grants: new Map(), // key `${store_id}:${mode}:${provider_order_id}`
  entitlements: new Map(), // buyerKey -> { buyer_key, credits, active_tier, orders:Set }
  events: new Map(), // `${store_id}:${mode}:${event_key}` -> true
});

export function createMemoryDb() {
  const data = MEMORY_SCHEMA();
  return { kind: "memory", data };
}

const SQL_CREATE = [
  `CREATE TABLE IF NOT EXISTS waffo_orders (
    order_id TEXT PRIMARY KEY,
    merchant_reference TEXT NOT NULL UNIQUE,
    buyer_key TEXT NOT NULL,
    session_id TEXT,
    user_id TEXT,
    project_id TEXT NOT NULL,
    store_id TEXT NOT NULL,
    mode TEXT NOT NULL,
    tier_id TEXT NOT NULL,
    credits INTEGER NOT NULL,
    period TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    currency TEXT NOT NULL,
    provider_session_id TEXT,
    provider_order_id TEXT,
    status TEXT NOT NULL,
    checkout_url TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_waffo_orders_session ON waffo_orders(provider_session_id)`,
  `CREATE INDEX IF NOT EXISTS idx_waffo_orders_provider_order ON waffo_orders(provider_order_id)`,
  `CREATE INDEX IF NOT EXISTS idx_waffo_orders_buyer ON waffo_orders(buyer_key)`,
  `CREATE TABLE IF NOT EXISTS waffo_grants (
    store_id TEXT NOT NULL,
    mode TEXT NOT NULL,
    provider_order_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    buyer_key TEXT NOT NULL,
    tier_id TEXT NOT NULL,
    credits INTEGER NOT NULL,
    refunded INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (store_id, mode, provider_order_id)
  )`,
  `CREATE TABLE IF NOT EXISTS waffo_entitlements (
    buyer_key TEXT PRIMARY KEY,
    credits INTEGER NOT NULL DEFAULT 0,
    active_tier TEXT,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS waffo_events (
    store_id TEXT NOT NULL,
    mode TEXT NOT NULL,
    event_key TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (store_id, mode, event_key)
  )`,
];

let d1SchemaReady = new WeakSet();

async function ensureD1(db) {
  if (d1SchemaReady.has(db)) return;
  for (const sql of SQL_CREATE) await db.prepare(sql).run();
  d1SchemaReady.add(db);
}

function rowToOrder(r) {
  if (!r) return null;
  return { ...r, refunded: undefined };
}

export function createD1Store(db) {
  return {
    kind: "d1",
    async insertOrder(o) {
      await ensureD1(db);
      await db.prepare(
        `INSERT INTO waffo_orders (order_id, merchant_reference, buyer_key, session_id, user_id, project_id, store_id, mode, tier_id, credits, period, amount_cents, currency, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        o.order_id, o.merchant_reference, o.buyer_key, o.session_id, o.user_id, o.project_id,
        o.store_id, o.mode, o.tier_id, o.credits, o.period, o.amount_cents, o.currency,
        o.status, o.created_at, o.updated_at
      ).run();
    },
    async updateOrder(orderId, patch) {
      await ensureD1(db);
      const keys = Object.keys(patch);
      if (!keys.length) return;
      const sql = `UPDATE waffo_orders SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE order_id = ?`;
      await db.prepare(sql).bind(...keys.map((k) => patch[k]), orderId).run();
    },
    async getOrderById(orderId) {
      await ensureD1(db);
      return rowToOrder(await db.prepare(`SELECT * FROM waffo_orders WHERE order_id = ?`).bind(orderId).first());
    },
    async getOrderByMerchantRef(ref) {
      await ensureD1(db);
      return rowToOrder(await db.prepare(`SELECT * FROM waffo_orders WHERE merchant_reference = ?`).bind(ref).first());
    },
    async getOrderByProviderSession(sessionId) {
      await ensureD1(db);
      return rowToOrder(await db.prepare(`SELECT * FROM waffo_orders WHERE provider_session_id = ?`).bind(sessionId).first());
    },
    async getOrderByProviderOrderId(storeId, mode, providerOrderId) {
      await ensureD1(db);
      const where = ["provider_order_id = ?"];
      const binds = [providerOrderId];
      if (storeId && storeId !== "*") { where.push("store_id = ?"); binds.push(storeId); }
      if (mode && mode !== "*") { where.push("mode = ?"); binds.push(mode); }
      return rowToOrder(await db.prepare(
        `SELECT * FROM waffo_orders WHERE ${where.join(" AND ")} ORDER BY updated_at DESC LIMIT 1`
      ).bind(...binds).first());
    },
    // Atomic, idempotent grant keyed by (store, mode, provider_order_id).
    async grantOnce({ storeId, mode, providerOrderId, orderId, buyerKey, tierId, credits, eventKey }) {
      await ensureD1(db);
      const now = Date.now();
      const statements = [];
      if (eventKey) {
        statements.push(db.prepare(
          `INSERT OR IGNORE INTO waffo_events (store_id, mode, event_key, created_at) VALUES (?, ?, ?, ?)`
        ).bind(storeId, mode, eventKey, now));
      }
      statements.push(db.prepare(
        `INSERT OR IGNORE INTO waffo_grants (store_id, mode, provider_order_id, order_id, buyer_key, tier_id, credits, refunded, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
      ).bind(storeId, mode, providerOrderId, orderId, buyerKey, tierId, credits, now));
      const res = await db.batch(statements);
      const grantRes = res[res.length - 1];
      const inserted = Number(grantRes?.meta?.changes ?? 0) > 0;
      if (inserted) {
        const existing = await this.getEntitlement(buyerKey);
        const nextCredits = (existing?.credits || 0) + credits;
        await db.prepare(
          `INSERT INTO waffo_entitlements (buyer_key, credits, active_tier, updated_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(buyer_key) DO UPDATE SET credits = excluded.credits, active_tier = excluded.active_tier, updated_at = excluded.updated_at`
        ).bind(buyerKey, nextCredits, tierId, now).run();
      }
      return { granted: inserted, alreadyGranted: !inserted };
    },
    async markRefundedOnce({ storeId, mode, providerOrderId, refundId }) {
      await ensureD1(db);
      const now = Date.now();
      const key = refundId ? `refund:${refundId}` : `refund-order:${providerOrderId}`;
      const ev = await db.prepare(`INSERT OR IGNORE INTO waffo_events (store_id, mode, event_key, created_at) VALUES (?, ?, ?, ?)`)
        .bind(storeId, mode, key, now).run();
      if (!(Number(ev?.meta?.changes ?? 0) > 0)) return { revoked: false, duplicate: true };
      const grant = await db.prepare(`SELECT * FROM waffo_grants WHERE store_id = ? AND mode = ? AND provider_order_id = ? AND refunded = 0`)
        .bind(storeId, mode, providerOrderId).first();
      if (!grant) return { revoked: false };
      await db.prepare(`UPDATE waffo_grants SET refunded = 1 WHERE store_id = ? AND mode = ? AND provider_order_id = ?`)
        .bind(storeId, mode, providerOrderId).run();
      const ent = await this.getEntitlement(grant.buyer_key);
      const next = Math.max(0, (ent?.credits || 0) - Number(grant.credits || 0));
      await db.prepare(`UPDATE waffo_entitlements SET credits = ?, updated_at = ? WHERE buyer_key = ?`)
        .bind(next, now, grant.buyer_key).run();
      await db.prepare(`UPDATE waffo_orders SET status = 'refunded', updated_at = ? WHERE order_id = ?`)
        .bind(now, grant.order_id).run();
      return { revoked: true };
    },
    async getEntitlement(buyerKey) {
      await ensureD1(db);
      return await db.prepare(`SELECT buyer_key, credits, active_tier FROM waffo_entitlements WHERE buyer_key = ?`).bind(buyerKey).first() || null;
    },
  };
}

export function createMemoryStore(memDb) {
  const d = memDb.data;
  return {
    kind: "memory",
    async insertOrder(o) {
      if ([...d.orders.values()].some((x) => x.merchant_reference === o.merchant_reference)) throw new Error("duplicate merchant_reference");
      d.orders.set(o.order_id, { ...o });
    },
    async updateOrder(orderId, patch) {
      const o = d.orders.get(orderId);
      if (o) d.orders.set(orderId, { ...o, ...patch });
    },
    async getOrderById(orderId) {
      const o = d.orders.get(orderId);
      return o ? { ...o } : null;
    },
    async getOrderByMerchantRef(ref) {
      for (const o of d.orders.values()) if (o.merchant_reference === ref) return { ...o };
      return null;
    },
    async getOrderByProviderSession(sessionId) {
      for (const o of d.orders.values()) if (o.provider_session_id && o.provider_session_id === sessionId) return { ...o };
      return null;
    },
    async getOrderByProviderOrderId(storeId, mode, providerOrderId) {
      for (const o of [...d.orders.values()].reverse()) {
        if ((!storeId || storeId === "*" || o.store_id === storeId) && (!mode || mode === "*" || o.mode === mode) && o.provider_order_id === providerOrderId) return { ...o };
      }
      return null;
    },
    async grantOnce({ storeId, mode, providerOrderId, orderId, buyerKey, tierId, credits, eventKey }) {
      if (eventKey) {
        const ek = `${storeId}:${mode}:${eventKey}`;
        if (d.events.has(ek)) return { granted: false, duplicateEvent: true, alreadyGranted: true };
        d.events.set(ek, true);
      }
      const key = `${storeId}:${mode}:${providerOrderId}`;
      if (d.grants.has(key)) return { granted: false, alreadyGranted: true };
      d.grants.set(key, { store_id: storeId, mode, provider_order_id: providerOrderId, order_id: orderId, buyer_key: buyerKey, tier_id: tierId, credits });
      const ent = d.entitlements.get(buyerKey) || { buyer_key: buyerKey, credits: 0, active_tier: null };
      ent.credits += credits;
      ent.active_tier = tierId;
      d.entitlements.set(buyerKey, ent);
      await this.updateOrder(orderId, { status: "granted", provider_order_id: providerOrderId, updated_at: Date.now() });
      return { granted: true, alreadyGranted: false };
    },
    async markRefundedOnce({ storeId, mode, providerOrderId, refundId }) {
      const key = refundId ? `refund:${refundId}` : `refund-order:${providerOrderId}`;
      const ek = `${storeId}:${mode}:${key}`;
      if (d.events.has(ek)) return { revoked: false, duplicate: true };
      d.events.set(ek, true);
      const gk = `${storeId}:${mode}:${providerOrderId}`;
      const g = d.grants.get(gk);
      if (!g) {
        const ord = await this.getOrderByProviderOrderId(storeId, mode, providerOrderId);
        if (ord) await this.updateOrder(ord.order_id, { status: "refunded", updated_at: Date.now() });
        return { revoked: false };
      }
      g.refunded = true;
      const ent = d.entitlements.get(g.buyer_key);
      if (ent) ent.credits = Math.max(0, ent.credits - g.credits);
      await this.updateOrder(g.order_id, { status: "refunded", updated_at: Date.now() });
      return { revoked: true };
    },
    async getEntitlement(buyerKey) {
      const ent = d.entitlements.get(buyerKey);
      return ent ? { buyer_key: ent.buyer_key, credits: ent.credits, active_tier: ent.active_tier } : null;
    },
  };
}

// ---- Validation & binding checks --------------------------------------------

export function resolveTier(params, catalog = WAFFO_TIERS) {
  const tierId = params.tierId || params.tier || params.plan || params.planId;
  if (!tierId || typeof tierId !== "string" || !catalog[tierId]) {
    return { ok: false, code: "unknown_plan", status: 400 };
  }
  const tier = catalog[tierId];
  const amountRaw = params.amountCents ?? params.amount_cents ?? params.amount ?? params.priceCents ?? params.price;
  if (params.amountRequired || params.expectAmountCheck) {
    if (amountRaw === undefined || amountRaw === null || amountRaw === "") {
      return { ok: false, code: "missing_price", status: 400 };
    }
  }
  if (amountRaw !== undefined && amountRaw !== null && amountRaw !== "") {
    const cents = typeof amountRaw === "number" && amountRaw > 0 && amountRaw < 1000 && !Number.isInteger(amountRaw)
      ? Math.round(amountRaw * 100)
      : Number(amountRaw);
    if (!Number.isFinite(cents) || cents <= 0) return { ok: false, code: "missing_price", status: 400 };
    if (cents !== tier.amountCents) return { ok: false, code: "wrong_amount", status: 400 };
  }
  const interval = params.interval || params.billingPeriod || params.period || params.billing_period;
  if (params.subscription === true || (interval !== undefined && interval !== null && interval !== "" && interval !== "one-time" && interval !== "one_time")) {
    return { ok: false, code: "wrong_interval", status: 400 };
  }
  return { ok: true, tier };
}

export function pickNumber(...vals) {
  for (const v of vals) {
    if (v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v))) return Number(v);
  }
  return null;
}

// Normalize a Waffo order/session payload (real API shapes + test fixture shapes).
export function inspectProviderOrder(rawOrder, rawSession) {
  const o = rawOrder?.order || rawOrder?.data || rawOrder || {};
  const s = rawSession?.session || rawSession?.checkoutSession || rawSession || {};
  const currency = String(o.currency || o.priceSnapshot?.currency || s.currency || "").toUpperCase();
  const amountCents = pickNumber(o.totalAmount, o.amount, o.total, o.priceAmount, o.paidAmount, o.amountCents, s.amountTotal, s.amount);
  const originalCents = pickNumber(o.subtotalAmount, o.originalAmount, o.priceSnapshot?.amount, o.unitPrice);
  const discountCents = pickNumber(o.discountAmount, o.discountCents, 0) || 0;
  const status = String(o.status || o.orderStatus || "").toLowerCase();
  const payStatus = String(o.paymentStatus || o.payStatus || s.paymentStatus || s.status || "").toLowerCase();
  const modeRaw = String(o.mode || o.environment || o.env || s.mode || s.environment || "").toLowerCase();
  const mode = modeRaw === "production" || modeRaw === "prod" || modeRaw === "live" ? "live" : modeRaw === "test" || modeRaw === "sandbox" || modeRaw === "dev" ? "test" : "";
  const merchantRef = o.orderMerchantExternalId || o.merchantReference || o.externalOrderId || o.metadata?.merchant_reference || s.orderMerchantExternalId || s.metadata?.merchant_reference || null;
  const providerOrderId = o.orderId || o.id || (typeof s.orderId === "string" ? s.orderId : null) || null;
  const sessionId = o.sessionId || o.checkoutSessionId || s.sessionId || s.id || null;
  const storeId = o.storeId || s.storeId || null;
  const storeSlug = o.storeSlug || o.store?.slug || s.storeSlug || null;
  const projectId = o.metadata?.shipsite_project_id || s.metadata?.shipsite_project_id || null;
  const tierMeta = o.metadata?.shipsite_tier_id || s.metadata?.shipsite_tier_id || o.tierId || null;
  const productId = o.productId || o.product?.id || o.items?.[0]?.productId || s.productId || null;
  const interval = o.billingPeriod || o.interval || s.billingPeriod || s.interval || "one-time";
  const settled = /^(completed|paid|succeeded|success|fulfilled)$/.test(status) || /^(paid|succeeded|completed)$/.test(payStatus) || o.paid === true;
  const refunded = /refund/.test(status) || /refund/.test(payStatus) || o.refunded === true || Boolean(o.refundedAt);
  const canceled = /cancel|expire|fail|void/.test(status) || /cancel|expire|fail/.test(payStatus);
  const discountsConsistent = originalCents !== null && amountCents !== null
    ? (discountCents >= 0 && Math.abs(originalCents - discountCents - amountCents) <= 1)
    : true;
  return {
    providerOrderId, sessionId, storeId, storeSlug, projectId, tierMeta, productId,
    merchantRef, amountCents, discountCents, currency, mode, interval,
    settled, refunded, canceled, discountsConsistent, status, payStatus,
  };
}

export function verifyBinding(order, info, config) {
  if (!info) return { ok: false, reason: "no_provider_record" };
  if (info.mode && info.mode !== order.mode) return { ok: false, reason: "mode_mismatch" };
  if (config.storeId) {
    if (info.storeId && info.storeId !== config.storeId) return { ok: false, reason: "store_mismatch" };
    if (config.storeSlug && info.storeSlug && info.storeSlug !== config.storeSlug) return { ok: false, reason: "store_slug_mismatch" };
  }
  // Conflicting project metadata is always rejected; absence of metadata is fine because merchant ref binds it.
  if (info.projectId && info.projectId !== config.projectId) return { ok: false, reason: "project_mismatch" };
  if (!info.merchantRef || info.merchantRef !== order.merchant_reference) return { ok: false, reason: "merchant_reference_mismatch" };
  if (order.provider_session_id && info.sessionId && info.sessionId !== order.provider_session_id) return { ok: false, reason: "session_mismatch" };
  if (order.provider_order_id && info.providerOrderId && info.providerOrderId !== order.provider_order_id) return { ok: false, reason: "order_id_mismatch" };
  // A session ID is not an order ID: never accept cs_ session id as the order identifier.
  if (!info.providerOrderId || (order.provider_session_id && info.providerOrderId === order.provider_session_id)) {
    return { ok: false, reason: "missing_provider_order_id" };
  }
  if (info.currency !== order.currency) return { ok: false, reason: "currency_mismatch" };
  if (info.amountCents !== order.amount_cents || !info.discountsConsistent) return { ok: false, reason: "amount_or_discount_mismatch" };
  if (info.interval && info.interval !== "one-time" && info.interval !== "one_time") return { ok: false, reason: "interval_mismatch" };
  if (info.productId && order.product_id && info.productId !== order.product_id) return { ok: false, reason: "product_mismatch" };
  return { ok: true };
}

export function isOriginAllowed(origin) {
  if (!origin || typeof origin !== "string") return null;
  try {
    const u = new URL(origin);
    if (u.protocol !== "https:" && u.hostname !== "localhost" && u.hostname !== "127.0.0.1") return null;
    if (/^([a-z0-9-]+\.)*shipsite-preview\.dev$/i.test(u.hostname)) return null;
    return u.origin;
  } catch {
    return null;
  }
}

export function verifiedReturnOrigin(request, env) {
  const configured = isOriginAllowed(env.PREVIEW_ORIGIN) || (env.SHIPSITE_ENVIRONMENT !== "production" ? isOriginAllowed(env.NEXT_PUBLIC_SITE_URL) : null);
  const reqOrigin = isOriginAllowed(new URL(request.url).origin);
  // Preview must use the exact request preview origin (never a placeholder).
  if (reqOrigin && (reqOrigin.endsWith(".workers.dev") || reqOrigin.endsWith(".shipsite-preview.dev") || reqOrigin.startsWith("http://localhost"))) return reqOrigin;
  const fallback = isOriginAllowed(env.NEXT_PUBLIC_SITE_URL) || configured || reqOrigin || "https://localhost";
  return fallback === "https://shipsite-preview.dev" ? "https://localhost" : fallback;
}

function buyerOwnsOrder(order, buyerKey, userId) {
  if (buyerKey && order.buyer_key === buyerKey) return true;
  if (userId && order.user_id && order.user_id === userId) return true;
  return false;
}

// Reconcile one persisted order against the provider's server-side records.
// Only grants when settled and every binding (store, mode, project, merchant ref,
// session, amount incl. discounts, currency, interval) verifies.
export async function reconcileOrder({ store, provider, order, config }) {
  if (!order.provider_session_id && !order.provider_order_id) return { order, granted: false, reason: "awaiting_provider_session" };
  let rawSession = null;
  let rawOrder = null;
  if (order.provider_session_id && provider.getCheckoutSession) {
    rawSession = await provider.getCheckoutSession(order.provider_session_id);
  }
  // Resolve the exact order from the session -> order lookup or saved order id.
  const sessionInfo = rawSession ? inspectProviderOrder(null, rawSession) : null;
  if (sessionInfo?.providerOrderId && !order.provider_order_id) {
    if (!sessionInfo.sessionId || sessionInfo.sessionId !== order.provider_session_id) {
      return { order, granted: false, reason: "session_order_join_unverified" };
    }
    rawOrder = provider.getOrder ? await provider.getOrder(sessionInfo.providerOrderId) : null;
  } else if (order.provider_order_id && provider.getOrder) {
    rawOrder = await provider.getOrder(order.provider_order_id);
  } else if (provider.getOrderByMerchantReference) {
    rawOrder = await provider.getOrderByMerchantReference(order.merchant_reference);
  }

  if (!rawOrder) {
    // A session alone or pending session is never a grant.
    return { order: await store.getOrderById(order.order_id), granted: false, reason: "order_not_settled" };
  }
  const info = inspectProviderOrder(rawOrder, rawSession);
  let binding = verifyBinding(order, info, config);
  if (!binding.ok && binding.reason === "merchant_reference_mismatch" && !info.merchantRef
      && rawSession && order.provider_session_id && info.sessionId === order.provider_session_id
      && sessionInfo && sessionInfo.sessionId === order.provider_session_id) {
    const relaxed = verifyBinding(order, { ...info, merchantRef: order.merchant_reference }, config);
    if (relaxed.ok) binding = relaxed;
  }
  if (!binding.ok) {
    await store.updateOrder(order.order_id, { updated_at: Date.now(), last_error: undefined });
    return { order: await store.getOrderById(order.order_id), granted: false, reason: binding.reason };
  }
  if (info.refunded) {
    await store.markRefundedOnce({ storeId: order.store_id, mode: order.mode, providerOrderId: info.providerOrderId, refundId: info.refundId || null });
    return { order: await store.getOrderById(order.order_id), granted: false, reason: "refunded" };
  }
  if (!info.settled || info.canceled) {
    return { order: await store.getOrderById(order.order_id), granted: false, reason: "payment_not_settled" };
  }
  // Only now link provider order id (learned from verified server-side lookup, never backfilled by hand).
  if (order.provider_order_id !== info.providerOrderId) {
    await store.updateOrder(order.order_id, { provider_order_id: info.providerOrderId, updated_at: Date.now() });
  }
  const res = await store.grantOnce({
    storeId: order.store_id,
    mode: order.mode,
    providerOrderId: info.providerOrderId,
    orderId: order.order_id,
    buyerKey: order.buyer_key,
    tierId: order.tier_id,
    credits: order.credits,
  });
  return { order: await store.getOrderById(order.order_id), granted: true, alreadyGranted: res.alreadyGranted, reason: res.granted ? "granted" : "already_granted" };
}
