// Provider adapter: talks to Waffo (pancake.waffo.ai) with the owner's
// PAYMENT_MERCHANT_ID / PAYMENT_PRIVATE_KEY and normalizes live API records
// into the shapes lib/waffo-orders.mjs (inspectProviderOrder/verifyBinding)
// understands. Pure dependency injection: offline tests pass a mock instead.
import { WaffoPancake } from "@waffo/pancake-ts";
import { inspectProviderOrder } from "./waffo-orders.mjs";

function centsFromDecimal(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
}

// Flatten a Waffo GraphQL onetimeOrder record into a payload
// inspectProviderOrder reads (amount fields in cents, metadata as a map).
function normalizeWaffoOrder(raw) {
  const o = raw?.onetimeOrder ?? raw?.data?.onetimeOrder ?? raw;
  if (!o || typeof o !== "object") return o ?? null;
  const snap = o.priceSnapshot || {};
  const totalCents = centsFromDecimal(snap.total);
  const subtotalCents = centsFromDecimal(snap.subtotal);
  const out = { ...o };
  if (totalCents !== null) out.totalAmount = totalCents;
  const taxCents = centsFromDecimal(snap.taxAmount);
  if (totalCents !== null && (taxCents === null || taxCents === 0)) {
    out.subtotalAmount = centsFromDecimal(snap.subtotal) ?? totalCents;
    out.discountAmount = Math.max(0, out.subtotalAmount - totalCents);
  } else if (totalCents !== null) {
    // Tax present: keep the binding check exact (original - discount == amount)
    // without misreading tax as a discount.
    out.subtotalAmount = totalCents;
    out.discountAmount = 0;
  }
  if (o.testMode !== undefined) out.mode = o.testMode ? "test" : "live";
  if (Array.isArray(o.metadata)) {
    out.metadata = Object.fromEntries(o.metadata.map((m) => [m.key, m.value]));
  } else if (o.metadata && typeof o.metadata === "object") {
    out.metadata = o.metadata;
  }
  if (o.onetimeProduct?.id && !out.productId) out.productId = o.onetimeProduct.id;
  if (o.onetimeProduct?.name && !out.productName) out.productName = o.onetimeProduct.name;
  // Payment records refine settled/refunded state.
  if (Array.isArray(o.payments) && o.payments.length) {
    const best = o.payments.find((p) => String(p.status).toLowerCase() === "succeeded") || o.payments[o.payments.length - 1];
    if (best) {
      const ps = String(best.status).toLowerCase();
      if (ps === "succeeded" || ps === "paid") out.paymentStatus = "paid";
      else if (ps === "failed") out.paymentStatus = "failed";
      out.status = ps === "succeeded" ? "completed" : o.status;
      if (best.refunds?.some((r) => String(r.status).toLowerCase() === "succeeded")) out.refunded = true;
    }
  }
  return out;
}

export function createWaffoProvider({ merchantId, privateKey, mode }) {
  if (!merchantId || !privateKey) return null;
  const client = new WaffoPancake({ merchantId, privateKey });

  const ORDER_FIELDS = `
    id buyerEmail currency status testMode orderMerchantExternalId storeId
    metadata { key value }
    priceSnapshot { currency subtotal taxAmount total }
    onetimeProduct { id name }
    payments { id status refunds { id status } }
    createdAt updatedAt
  `;

  return {
    mode,
    client,
    async getOrder(orderId) {
      const res = await client.graphql.query({
        query: `query ($id: String!) { onetimeOrder(id: $id) { ${ORDER_FIELDS} } }`,
        variables: { id: orderId },
      });
      return normalizeWaffoOrder(res);
    },
    async getOrderByMerchantReference(ref) {
      const res = await client.graphql.query({
        query: `query ($ref: String!) {
          payments(filter: { orderMerchantExternalId: { eq: $ref } }) {
            id status
            onetimeOrder { id }
          }
        }`,
        variables: { ref },
      });
      const list = res?.payments ?? res?.data?.payments ?? [];
      const hit = Array.isArray(list) ? list.find((p) => p?.onetimeOrder?.id) : null;
      if (!hit) return null;
      return this.getOrder(hit.onetimeOrder.id);
    },
    async createCheckoutSession({ productId, currency, merchantReference, metadata, successUrl, cancelUrl, expiresInSeconds, buyerEmail }) {
      const params = {
        productId,
        currency,
        orderMerchantExternalId: merchantReference,
        metadata,
        expiresInSeconds: expiresInSeconds || 1800,
      };
      if (successUrl) params.successUrl = successUrl;
      if (cancelUrl) params.cancelUrl = cancelUrl;
      if (buyerEmail) params.buyerEmail = buyerEmail;
      const res = await client.checkout.anonymous.create(params);
      const sessionId = res?.sessionId || res?.id || null;
      const checkoutUrl = res?.checkoutUrl || res?.url || null;
      if (!checkoutUrl) throw new Error("waffo_checkout_no_url");
      return { sessionId, checkoutUrl, raw: res };
    },
    // Used by /api/pay/status to prove the live key works and list the store's
    // active public products, so the reported catalog is read from Waffo.
    async listStoreProducts(storeId) {
      const res = await client.onetimeProducts.list({ storeId });
      const list = Array.isArray(res) ? res : res?.products ?? res?.data ?? [];
      return list;
    },
    inspect: inspectProviderOrder,
  };
}
