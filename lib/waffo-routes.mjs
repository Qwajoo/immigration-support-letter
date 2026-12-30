// Real Waffo handlers for /api/pay/* — one-time purchases only (single $9.90, family-5 $19.90).
// Preview runs on PAYMENT_TEST_MERCHANT_ID / PAYMENT_TEST_PRIVATE_KEY (test mode);
// production reads PAYMENT_MERCHANT_ID / PAYMENT_PRIVATE_KEY (live mode).
// All fulfillment logic lives in lib/waffo-orders.mjs (DI, offline-testable).
import {
  WAFFO_TIERS, BUYER_COOKIE, LAST_ORDER_COOKIE, parseCookies, cookieString,
  jsonResponse, buyerKeyFromRequest, resolveTier, inspectProviderOrder,
  verifyBinding, reconcileOrder, verifiedReturnOrigin,
} from "./waffo-orders.mjs";

export function payConfigFromEnv(env) {
  const isProd = env.SHIPSITE_ENVIRONMENT === "production";
  return {
    projectId: env.SHIPSITE_PROJECT_ID || null,
    storeId: env.WAFFO_STORE_ID || null,
    storeSlug: env.WAFFO_STORE_SLUG || null,
    merchantId: isProd ? env.PAYMENT_MERCHANT_ID : env.PAYMENT_TEST_MERCHANT_ID,
    privateKey: isProd ? env.PAYMENT_PRIVATE_KEY : env.PAYMENT_TEST_PRIVATE_KEY,
    mode: isProd ? "live" : "test",
    productIds: {
      single: env.WAFFO_PRODUCT_SINGLE || null,
      "family-5": env.WAFFO_PRODUCT_FAMILY_5 || null,
    },
  };
}

export function makeProvider({ merchantId, privateKey }) {
  const { WaffoPancake, verifyWebhook } = globalThis.__waffoSdk;
  const client = new WaffoPancake({ merchantId, privateKey });
  const cents = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
  };
  async function gql(query, variables) {
    const res = await client.graphql.query({ query, variables });
    const errs = res?.errors;
    if (errs && errs.length) throw new Error(errs[0]?.message || "waffo_graphql_error");
    return res?.data ?? res;
  }
  const ORDER_QUERY = `query ($id: String!) {
    onetimeOrder(id: $id) {
      id currency status testMode
      priceSnapshot { currency subtotal taxAmount total }
      onetimeProduct { id name }
    }
  }`;
  function mapOrder(raw, extra = {}) {
    const o = raw?.onetimeOrder || raw?.order || raw || {};
    const snap = o.priceSnapshot || {};
    const amountCents = cents(snap.total) ?? cents(snap.subtotal);
    const subtotalAmount = cents(snap.subtotal);
    return {
      orderId: o.id || extra.orderId || null,
      orderMerchantExternalId: o.orderMerchantExternalId || extra.orderMerchantExternalId || null,
      amountCents,
      subtotalAmount,
      discountAmount: subtotalAmount !== null && amountCents !== null ? Math.max(0, subtotalAmount - amountCents) : 0,
      currency: (o.currency || snap.currency || null),
      status: o.status || null,
      testMode: o.testMode,
      productId: o.onetimeProduct?.id || o.productId || null,
    };
  }
  return {
    async createCheckout(params) {
      return await client.checkout.anonymous.create(params);
    },
    async getOrder(providerOrderId) {
      return mapOrder(await gql(ORDER_QUERY, { id: providerOrderId }));
    },
    // Verified server-side lookup joining this exact merchant reference to its order.
    async getOrderByMerchantReference(ref) {
      const data = await gql(
        `query ($ref: String!) {
           payments(filter: { orderMerchantExternalId: { eq: $ref } }) {
             id orderId status orderMerchantExternalId
           }
         }`,
        { ref }
      );
      const rows = data?.payments || [];
      if (!rows.length) return null;
      const oid = rows[0]?.orderId || rows[0]?.onetimeOrder?.id;
      if (!oid) return null;
      return mapOrder(await gql(ORDER_QUERY, { id: oid }), {
        orderMerchantExternalId: rows[0].orderMerchantExternalId || ref,
        orderId: oid,
      });
    },
    async listOneTimeProducts(storeId) {
      const data = await gql(
        `query ($storeId: String!) {
          onetimeProducts(storeId: $storeId) {
            id name status metadata
            prices { currency priceInfo { amount } }
          }
        }`,
        { storeId }
      );
      return data?.onetimeProducts || [];
    },
    verifyWebhookEvent(rawBody, signatureHeader) {
      return verifyWebhook(rawBody, signatureHeader);
    },
  };
}

// Injected SDK indirection so offline tests can mock the provider wholesale.
export function setWaffoSdk(mod) { globalThis.__waffoSdk = mod; }
setWaffoSdk(await import("@waffo/pancake-ts"));

function readyConfig(config) {
  return Boolean(
    config.merchantId && config.privateKey && config.storeId && config.projectId &&
    config.productIds.single && config.productIds["family-5"]
  );
}

const resolvedProductCache = new Map();

function isBrowserNavigation(request) {
  const accept = request?.headers?.get?.("accept") || "";
  const mode = request?.headers?.get?.("sec-fetch-mode") || "";
  return mode === "navigate" || /text\/html/i.test(accept);
}

async function withResolvedProducts(config, provider) {
  const ids = { ...config.productIds };
  const missing = ["single", "family-5"].filter((t) => !ids[t]);
  if (!missing.length) return config;
  if (!config.merchantId || !config.privateKey || !config.storeId || !config.projectId) return config;
  const key = `${config.mode}:${config.storeId}:${config.merchantId}`;
  const cached = resolvedProductCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    for (const t of missing) if (cached.ids[t]) ids[t] = cached.ids[t];
    return { ...config, productIds: ids };
  }
  const client = provider || (globalThis.__waffoSdk?.WaffoPancake ? makeProvider(config) : null);
  if (!client || typeof client.listOneTimeProducts !== "function") return config;
  try {
    const products = await Promise.race([
      client.listOneTimeProducts(config.storeId),
      new Promise((_, rej) => { const timer = setTimeout(() => rej(new Error("lookup_timeout")), 4000); timer.unref?.(); }),
    ]);
    const found = {};
    for (const tierId of missing) {
      const tier = WAFFO_TIERS[tierId];
      const match = (products || []).find((item) => {
        if (!item || item.status !== "active") return false;
        const usd = (item.prices || []).find((pr) => String(pr.currency).toUpperCase() === tier.currency);
        if (!usd) return false;
        const cents = Math.round(Number(usd.priceInfo?.amount) * 100);
        if (cents !== tier.amountCents) return false;
        let meta = item.metadata;
        if (typeof meta === "string") { try { meta = JSON.parse(meta); } catch { meta = null; } }
        if (meta && meta.shipsite_project_id && meta.shipsite_project_id !== config.projectId) return false;
        if (meta && meta.shipsite_tier_id && meta.shipsite_tier_id !== tierId) return false;
        return true;
      });
      if (match?.id) found[tierId] = match.id;
    }
    const merged = { ...(cached?.ids || {}), ...found };
    resolvedProductCache.set(key, { ids: merged, expiresAt: Date.now() + (Object.keys(found).length ? 300000 : 60000) });
    for (const t of missing) if (merged[t]) ids[t] = merged[t];
  } catch {
    // Lookup failure leaves checkout unready rather than guessing IDs.
  }
  return { ...config, productIds: ids };
}

export async function handlePayStatus({ env, provider = null }) {
  let config = payConfigFromEnv(env);
  config = await withResolvedProducts(config, provider);
  const keysBound = Boolean(config.merchantId && config.privateKey);
  return jsonResponse({
    provider: "waffo",
    keysBound,
    ready: readyConfig(config) && keysBound,
    mode: config.mode,
    project: config.projectId,
    store: config.storeId,
    products: { single: config.productIds.single, "family-5": config.productIds["family-5"] },
  });
}

export async function handlePayPlan({ env, store, provider, request }) {
  const config = payConfigFromEnv(env);
  const url = new URL(request.url);
  const ref = url.searchParams.get("ref");
  let refresh = null;
  if (ref && store) {
    const buyerKey = await buyerKeyFromRequest(request);
    const userId = env.__siteUserId ? env.__siteUserId(request) : null;
    const order = await store.getOrderByMerchantRef(ref);
    if (!order || !buyerKey || (order.buyer_key !== buyerKey && !(userId && order.user_id === userId))) {
      refresh = { outcome: "unverified" };
    } else if (order.project_id !== config.projectId || order.store_id !== config.storeId || order.mode !== config.mode) {
      refresh = { outcome: "unverified" };
    } else {
      const res = await reconcileOrder({ store, provider, order, config });
      refresh = { outcome: res.granted ? "granted" : res.reason || "pending", alreadyGranted: res.alreadyGranted === true };
    }
  }
  const buyerKey = await buyerKeyFromRequest(request);
  const entitlement = buyerKey && store ? await store.getEntitlement(buyerKey) : null;
  return jsonResponse({
    provider: "waffo",
    mode: config.mode,
    project: config.projectId,
    tiers: Object.values(WAFFO_TIERS).map((t) => ({
      id: t.tierId, name: t.name, amountCents: t.amountCents,
      currency: t.currency, interval: t.interval, credits: t.credits,
      productId: config.productIds[t.tierId] || null,
    })),
    entitlement: entitlement
      ? { credits: entitlement.credits, activeTier: entitlement.active_tier }
      : { credits: 0, activeTier: null },
    refresh,
  });
}

async function redirect(url, extraHeaders = []) {
  const headers = new Headers({ Location: url, "Cache-Control": "no-store" });
  for (const c of extraHeaders) headers.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers });
}

const PRODUCTION_HOSTS = new Set(["immigrationsupportletter.com", "www.immigrationsupportletter.com"]);

export function isIsolatedPreviewHost(request) {
  try {
    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();
    if (PRODUCTION_HOSTS.has(host) || host.endsWith(".immigrationsupportletter.com")) return false;
    if (host === "shipsite-preview.dev") return false;
    return host === "localhost" || host === "127.0.0.1" || host.endsWith(".workers.dev") || host.endsWith(".shipsite-preview.dev");
  } catch {
    return false;
  }
}

export async function isAllowlistedTester(deps) {
  const { env, request } = deps;
  if (env.SHIPSITE_ENVIRONMENT === "production") return false;
  if (!isIsolatedPreviewHost(request)) return false;
  const raw = String(env.TESTER_EMAIL_ALLOWLIST || "").trim();
  if (!raw) return false;
  const allowed = new Set(raw.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean));
  if (!allowed.size) return false;
  try {
    const user = await deps.requireUser(request);
    const email = String(user?.email || "").trim().toLowerCase();
    return Boolean(email) && allowed.has(email);
  } catch {
    return false;
  }
}

export async function handlePayTestAccess(deps) {
  const ok = await isAllowlistedTester(deps);
  return jsonResponse({ allowlistedTester: ok, testControls: ok }, 200, { "Cache-Control": "no-store" });
}

export async function handlePayCheckout(deps) {
  const { env, store, provider, request } = deps;
  if (!(await isAllowlistedTester(deps))) {
    const accept = String(request.headers.get("accept") || "");
    const nav = request.method === "GET" && (accept.includes("text/html") || !accept.includes("application/json"));
    if (nav) {
      const target = new URL("/pricing/?checkout=unavailable", request.url);
      return Response.redirect(target.toString(), 303);
    }
    return jsonResponse({ error: "checkout_restricted" }, 403);
  }

  const config = await withResolvedProducts(payConfigFromEnv(env), provider);
  const browserNav = isBrowserNavigation(request);
  const unavailableNav = () => redirect(new URL("/pricing/?checkout=unavailable", request.url).toString(), []);
  if (!readyConfig(config)) {
    if (browserNav) return unavailableNav();
    return jsonResponse({ error: "checkout_not_configured", mode: config.mode }, 503);
  }
  if (!store || !provider) {
    if (browserNav) return unavailableNav();
    return jsonResponse({ error: "checkout_storage_unavailable" }, 503);
  }
  let body = {};
  if (request.method === "GET" || request.method === "HEAD") {
    body = Object.fromEntries(new URL(request.url).searchParams.entries());
  } else {
    try {
      const ct = request.headers.get("content-type") || "";
      body = ct.includes("application/json")
        ? await request.json()
        : Object.fromEntries((await request.formData()).entries());
    } catch { body = {}; }
  }
  if (!body.tierId && !body.tier && !body.plan && body.product) {
    if (WAFFO_TIERS[body.product]) body.tierId = body.product;
    else {
      const match = Object.keys(config.productIds).find(
        (k) => config.productIds[k] && config.productIds[k] === body.product
      );
      if (match) body.tierId = match;
    }
  }
  const resolved = resolveTier(body, WAFFO_TIERS);
  if (!resolved.ok) return browserNav ? unavailableNav() : jsonResponse({ error: resolved.code }, resolved.status || 400);
  const tier = resolved.tier;
  const productId = config.productIds[tier.tierId];
  if (!productId) return browserNav ? unavailableNav() : jsonResponse({ error: "product_missing" }, 503);

  const buyerToken = parseCookies(request.headers.get("cookie"))[BUYER_COOKIE];
  const token = buyerToken && /^[A-Za-z0-9_-]{16,128}$/.test(buyerToken)
    ? buyerToken
    : crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
  const buyerKey = await buyerKeyFromRequest({ headers: new Headers({ cookie: `${BUYER_COOKIE}=${token}` }) });

  const now = Date.now();
  const orderId = "ord_" + crypto.randomUUID().replace(/-/g, "");
  const merchantRef = `wfo-${config.mode}-${now.toString(36)}-${crypto.randomUUID().slice(0, 12)}`;
  const returnOrigin = verifiedReturnOrigin(request, env);
  const record = {
    order_id: orderId,
    merchant_reference: merchantRef,
    buyer_key: buyerKey,
    session_id: null,
    user_id: null,
    project_id: config.projectId,
    store_id: config.storeId,
    mode: config.mode,
    tier_id: tier.tierId,
    credits: tier.credits,
    period: "one-time",
    amount_cents: tier.amountCents,
    currency: tier.currency,
    provider_session_id: null,
    provider_order_id: null,
    status: "pending",
    checkout_url: null,
    created_at: now,
    updated_at: now,
  };
  // Persist the opaque order bound to buyer, project, test store, tier, amount, currency BEFORE redirect.
  try {
    await store.insertOrder(record);
  } catch {
    return browserNav ? unavailableNav() : jsonResponse({ error: "checkout_storage_unavailable" }, 503);
  }
  let session;
  try {
    session = await provider.createCheckout({
      productId,
      currency: tier.currency || "USD",
      successUrl: `${returnOrigin}/api/pay/return?ref=${encodeURIComponent(merchantRef)}`,
      orderMerchantExternalId: merchantRef,
      metadata: {
        shipsite_project_id: config.projectId,
        shipsite_tier_id: tier.tierId,
        merchant_reference: merchantRef,
      },
      expiresInSeconds: 1800,
    });
  } catch (err) {
    try { await store.updateOrder(orderId, { status: "checkout_failed", updated_at: Date.now() }); } catch {}
    return browserNav ? unavailableNav() : jsonResponse({ error: "checkout_failed" }, 502);
  }
  const sessionId = session?.sessionId || session?.id || null;
  const checkoutUrl = session?.checkoutUrl || session?.url || null;
  if (!sessionId || !checkoutUrl) {
    try { await store.updateOrder(orderId, { status: "checkout_failed", updated_at: Date.now() }); } catch {}
    return browserNav ? unavailableNav() : jsonResponse({ error: "checkout_failed" }, 502);
  }
  // Bind the returned provider session to the persisted merchant reference before redirect.
  try {
    await store.updateOrder(orderId, { provider_session_id: sessionId, checkout_url: String(checkoutUrl), updated_at: Date.now() });
  } catch {
    return browserNav ? unavailableNav() : jsonResponse({ error: "checkout_storage_unavailable" }, 503);
  }
  return redirect(String(checkoutUrl), [
    cookieString(BUYER_COOKIE, token),
    cookieString(LAST_ORDER_COOKIE, merchantRef),
  ]);
}

export async function handlePayReturn({ env, store, provider, request }) {
  const config = payConfigFromEnv(env);
  const url = new URL(request.url);
  const ref = url.searchParams.get("ref") || parseCookies(request.headers.get("cookie"))[LAST_ORDER_COOKIE];
  const toPricing = (outcome) => redirect(`${url.origin}/pricing/?checkout=${outcome}`);
  if (!ref) return toPricing("unverified");
  const order = await store.getOrderByMerchantRef(ref);
  if (!order) return toPricing("unverified");
  // The return URL alone grants nothing: the buyer session must own this exact order.
  const buyerKey = await buyerKeyFromRequest(request);
  if (!buyerKey || order.buyer_key !== buyerKey) return toPricing("unverified");
  const res = await reconcileOrder({ store, provider, order, config });
  return toPricing(res.granted || res.alreadyGranted ? "success" : res.reason === "payment_not_settled" ? "pending" : "unverified");
}

// Build a provider-order view from the real Waffo webhook event schema
// (WebhookEventData: orderId, orderStatus, orderMerchantExternalId, orderMetadata,
//  productMetadata, currency, amount, subtotal, ...).
function providerOrderFromEvent(event, handlerMode) {
  const d = event?.data || {};
  const cents = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
  };
  return {
    orderId: d.orderId || d.id || null,
    sessionId: d.sessionId || d.checkoutSessionId || null,
    orderMerchantExternalId: d.orderMerchantExternalId || null,
    metadata: {
      shipsite_project_id: d.orderMetadata?.shipsite_project_id ?? null,
      shipsite_tier_id: d.productMetadata?.shipsite_tier_id ?? d.orderMetadata?.shipsite_tier_id ?? null,
    },
    amountCents: cents(d.amount ?? d.total),
    subtotalAmount: cents(d.subtotal ?? d.amount ?? d.total),
    discountAmount: 0,
    currency: d.currency || null,
    status: (d.orderStatus || d.status || "paid").toLowerCase(),
    environment: d.testMode === false ? "live" : d.testMode === true ? "test" : handlerMode,
    productId: d.productId || d.productMetadata?.shipsite_tier_id || null,
    interval: "one-time",
    refunded: /refund/i.test(String(d.orderStatus || "") + String(event?.eventType || "")),
    refundId: d.refundTicketMerchantExternalId || d.refundId || null,
  };
}

const GRANTABLE = new Set(["order.completed", "order.paid", "checkout.completed", "payment.succeeded", "one_time_order.completed"]);

export async function handlePayWebhook({ env, store, provider, request }) {
  const config = payConfigFromEnv(env);
  const raw = await request.text();
  const sig = request.headers.get("x-waffo-signature");
  let event;
  try {
    event = provider.verifyWebhookEvent
      ? provider.verifyWebhookEvent(raw, sig)
      : verifyWebhookRaw(raw, sig);
  } catch (err) {
    return jsonResponse({ ok: false, error: "invalid_signature" }, 400);
  }
  if (!event || !event.eventType) return jsonResponse({ ok: false, error: "invalid_signature" }, 400);
  const eventType = String(event.eventType);
  const d = event.data || {};
  const info = providerOrderFromEvent(event, config.mode);

  // Refund handling first: revoke, idempotent by refund id.
  if (/refund/i.test(eventType)) {
    const order = await findOrder({ store, info });
    if (!order) return jsonResponse({ ok: true, ignored: "no_matching_order" });
    if (info.mode && info.mode !== order.mode) return jsonResponse({ ok: true, ignored: "mode_mismatch" });
    await store.markRefundedOnce({
      storeId: order.store_id, mode: order.mode,
      providerOrderId: order.provider_order_id || info.orderId,
      refundId: info.refundId,
    });
    return jsonResponse({ ok: true });
  }
  if (!GRANTABLE.has(eventType)) return jsonResponse({ ok: true, ignored: "unrelated_event" });

  const order = await findOrder({ store, info });
  // Never infer the buyer from the last pending row: an unjoinable event is acked with no side effect.
  if (!order) return jsonResponse({ ok: true, ignored: "no_matching_order" });
  if (info.mode && info.mode !== order.mode) return jsonResponse({ ok: true, rejected: "mode_mismatch" });
  const binding = verifyBinding(order, inspectProviderOrder(
    { ...info, amountCents: info.amountCents, subtotalAmount: info.subtotalAmount, discountAmount: 0, totalAmount: info.amountCents },
    null
  ), config);
  if (!binding.ok) return jsonResponse({ ok: true, rejected: binding.reason });

  if (!order.provider_order_id && info.orderId && info.orderId !== order.provider_session_id) {
    await store.updateOrder(order.order_id, { provider_order_id: info.orderId, updated_at: Date.now() });
  }
  await store.grantOnce({
    storeId: order.store_id,
    mode: order.mode,
    providerOrderId: info.orderId,
    orderId: order.order_id,
    buyerKey: order.buyer_key,
    tierId: order.tier_id,
    credits: order.credits,
    eventKey: `${eventType}:${event.id || event.eventId || info.orderId}`,
  });
  return jsonResponse({ ok: true });
}

function verifyWebhookRaw() { throw new Error("no_verifier"); }

async function findOrder({ store, info }) {
  if (info.orderMerchantExternalId) {
    const byRef = await store.getOrderByMerchantRef(info.orderMerchantExternalId);
    if (byRef) return byRef;
  }
  if (info.orderId) {
    const byProvider = await store.getOrderByProviderOrderId(info.storeId || "*", info.mode || "*", info.orderId);
    if (byProvider) return byProvider;
    // Join through the persisted checkout session when the provider order id is new to us.
    if (info.sessionId) {
      const bySession = await store.getOrderByProviderSession(info.sessionId);
      if (bySession) return bySession;
    }
  }
  if (info.sessionId) return await store.getOrderByProviderSession(info.sessionId);
  return null;
}
