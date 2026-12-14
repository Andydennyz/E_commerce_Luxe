import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

const http = httpRouter();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]{128}$/.test(hex)) return null;
  const bytes = new Uint8Array(64);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

async function hmacSha512(secret: string, value: string): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return new Uint8Array(signature);
}

async function verifyPaystackSigningHeader(
  body: string,
  header: string,
  secret: string,
): Promise<boolean> {
  let timestamp: string | null = null;
  const signatures: string[] = [];

  for (const part of header.split(",")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key === "t") {
      if (timestamp !== null || !/^[0-9]+$/.test(value)) return false;
      timestamp = value;
    } else if (key === "v1") {
      const keySeparator = value.indexOf(":");
      if (keySeparator !== -1) {
        signatures.push(value.slice(keySeparator + 1));
      }
    }
  }

  if (timestamp === null || signatures.length === 0) return false;
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - Number(timestamp)) > 300) return false;

  const expected = await hmacSha512(secret, `${timestamp}.${body}`);
  return signatures.some((signature) => {
    const bytes = hexToBytes(signature);
    return bytes !== null && constantTimeEqual(expected, bytes);
  });
}

async function verifyLegacyPaystackSignature(
  body: string,
  signature: string,
  secret: string,
): Promise<boolean> {
  const expected = await hmacSha512(secret, body);
  const bytes = hexToBytes(signature);
  return bytes !== null && constantTimeEqual(expected, bytes);
}

// M-Pesa STK Push callback endpoint
// Safaricom will POST to this URL after a payment attempt
http.route({
  path: "/mpesa/callback",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    try {
      const body = await request.json() as {
        Body?: {
          stkCallback?: {
            MerchantRequestID: string;
            CheckoutRequestID: string;
            ResultCode: number;
            ResultDesc: string;
            CallbackMetadata?: {
              Item: Array<{ Name: string; Value?: string | number }>;
            };
          };
        };
      };

      const callback = body?.Body?.stkCallback;
      if (!callback) {
        return new Response(JSON.stringify({ ResultCode: 1, ResultDesc: "Invalid payload" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      const { MerchantRequestID, CheckoutRequestID, ResultCode, ResultDesc, CallbackMetadata } = callback;

      // Extract metadata items (only present on success)
      const items = CallbackMetadata?.Item ?? [];
      const getItem = (name: string) => items.find((i) => i.Name === name)?.Value;

      const receiptNumber = getItem("MpesaReceiptNumber") as string | undefined;
      const phone = getItem("PhoneNumber") as string | undefined;
      const amount = getItem("Amount") as number | undefined;

      await ctx.runMutation(internal.mpesa_mutations.handleCallback, {
        merchantRequestId: MerchantRequestID,
        checkoutRequestId: CheckoutRequestID,
        resultCode: ResultCode,
        resultDesc: ResultDesc,
        receiptNumber,
        phone,
        amount,
      });

      return new Response(JSON.stringify({ ResultCode: 0, ResultDesc: "Success" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch (err) {
      console.error("M-Pesa callback error:", err);
      return new Response(JSON.stringify({ ResultCode: 1, ResultDesc: "Internal error" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
  }),
});

// Paystack webhook endpoint
// Paystack will POST to this URL for payment events
http.route({
  path: "/paystack/webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    try {
      const rawBody = await request.text();
      const signingHeader = request.headers.get("paystack-signature") ?? "";
      const legacySignature = request.headers.get("x-paystack-signature") ?? "";

      if (!signingHeader && !legacySignature) {
        return new Response("Missing signature", { status: 400 });
      }

      let valid = false;
      if (signingHeader) {
        const signingSecret = process.env.PAYSTACK_WEBHOOK_SECRET ?? "";
        if (!signingSecret) {
          console.error(
            "Paystack webhook rejected because PAYSTACK_WEBHOOK_SECRET is not configured",
          );
          return new Response("Webhook is not configured", { status: 500 });
        }
        valid = await verifyPaystackSigningHeader(
          rawBody,
          signingHeader,
          signingSecret,
        );
      } else {
        const legacySecret = process.env.PAYSTACK_SECRET_KEY ?? "";
        if (!legacySecret) {
          console.error(
            "Paystack webhook rejected because PAYSTACK_SECRET_KEY is not configured",
          );
          return new Response("Webhook is not configured", { status: 500 });
        }
        valid = await verifyLegacyPaystackSignature(
          rawBody,
          legacySignature,
          legacySecret,
        );
      }
      if (!valid) {
        return new Response("Unauthorized", { status: 401 });
      }

      const event: unknown = JSON.parse(rawBody);
      if (!isRecord(event) || typeof event.event !== "string" || !isRecord(event.data)) {
        return new Response("Invalid webhook payload", { status: 400 });
      }

      if (event.event === "charge.success") {
        const { reference, status, amount, paid_at: paidAt } = event.data;
        if (
          typeof reference !== "string" ||
          typeof status !== "string" ||
          typeof amount !== "number" ||
          !Number.isFinite(amount) ||
          (paidAt !== undefined && paidAt !== null && typeof paidAt !== "string")
        ) {
          return new Response("Invalid payment event", { status: 400 });
        }
        await ctx.runMutation(internal.paystack_mutations.handleWebhook, {
          reference,
          status,
          amount,
          ...(typeof paidAt === "string" ? { paidAt } : {}),
        });
      }

      return new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch (err) {
      console.error("Paystack webhook error:", err);
      return new Response("Internal error", { status: 500 });
    }
  }),
});

export default http;
