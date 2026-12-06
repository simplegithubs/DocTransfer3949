import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, paddle-signature",
};

const PRICE_TO_PLAN: Record<string, { planType: string; days: number }> = {
  [Deno.env.get("PADDLE_PRO_PRICE_ID") || "pri_01m953feb20ackez1m5e6x839z"]: { planType: "pro", days: 30 },
  [Deno.env.get("PADDLE_BUSINESS_PRICE_ID") || "pri_01m953sankj01qm7bgbe7e17bp"]: { planType: "business", days: 30 },
  [Deno.env.get("PADDLE_DATAROOM_PRICE_ID") || "pri_01m954qteavr2xk0fvkj9e7qg7"]: { planType: "dataroom", days: 30 },
  [Deno.env.get("PADDLE_SINGLE_DEAL_PRICE_ID") || "pri_01m954qvce2fmtkedff19aap7p"]: { planType: "single_deal", days: 90 },
};

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyPaddleSignature(
  signatureHeader: string | null,
  rawBody: string,
  secret: string
): Promise<boolean> {
  if (!signatureHeader || !secret) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(";").map((part) => {
      const idx = part.indexOf("=");
      return idx === -1 ? [part.trim(), ""] : [part.slice(0, idx).trim(), part.slice(idx + 1).trim()];
    })
  );

  const ts = parts.ts;
  const h1 = parts.h1;
  if (!ts || !h1) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signedBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${ts}:${rawBody}`)
  );
  const computedHex = Array.from(new Uint8Array(signedBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return constantTimeEquals(computedHex.toLowerCase(), h1.toLowerCase());
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const rawBody = await req.text();
    const webhookSecret = Deno.env.get("PADDLE_WEBHOOK_SECRET") ?? "";
    const sigHeader = req.headers.get("Paddle-Signature") || req.headers.get("paddle-signature");

    if (webhookSecret) {
      const valid = await verifyPaddleSignature(sigHeader, rawBody, webhookSecret);
      if (!valid) {
        return new Response(JSON.stringify({ error: "Invalid Paddle webhook signature" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    } else {
      console.warn("PADDLE_WEBHOOK_SECRET is not set; skipping signature check.");
    }

    const event = JSON.parse(rawBody);
    const eventType: string = event?.event_type || "";
    const data = event?.data || {};
    const customData = data?.custom_data || {};

    const firstPriceId: string | undefined = data?.items?.[0]?.price?.id || data?.items?.[0]?.price_id;
    const mappedPlan = firstPriceId ? PRICE_TO_PLAN[firstPriceId] : undefined;

    const rawPlanType: string = customData.plan_type || mappedPlan?.planType || "pro";
    const resolvedPlan = rawPlanType === "standard" ? "pro" : rawPlanType;
    const defaultDays = mappedPlan?.days ?? (resolvedPlan === "single_deal" ? 90 : 30);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const userId: string | undefined = customData.user_id;
    const transactionRef: string = data?.subscription_id || data?.id || "";

    if (
      eventType === "transaction.completed" ||
      eventType === "transaction.paid" ||
      eventType === "subscription.activated" ||
      eventType === "subscription.updated"
    ) {
      if (!userId && !transactionRef) {
        return new Response(JSON.stringify({ received: true, skipped: "No user_id or subscription reference" }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const periodStartISO = data?.current_billing_period?.starts_at || new Date().toISOString();
      let periodEndISO = data?.current_billing_period?.ends_at;
      if (!periodEndISO) {
        const end = new Date();
        end.setDate(end.getDate() + defaultDays);
        periodEndISO = end.toISOString();
      }

      const subStatus = data?.status === "canceled" ? "canceled" : (data?.status === "past_due" ? "past_due" : "active");

      if (userId) {
        const { data: existingSub } = await supabase
          .from("subscriptions")
          .select("id")
          .eq("user_id", userId)
          .maybeSingle();

        const subPayload = {
          plan_type: resolvedPlan,
          status: subStatus,
          stripe_subscription_id: transactionRef || undefined,
          current_period_start: periodStartISO,
          current_period_end: periodEndISO,
          updated_at: new Date().toISOString(),
        };

        if (existingSub) {
          await supabase.from("subscriptions").update(subPayload).eq("user_id", userId);
        } else {
          await supabase.from("subscriptions").insert({
            user_id: userId,
            ...subPayload,
            created_at: new Date().toISOString(),
          });
        }

        await supabase
          .from("profiles")
          .update({
            tier: resolvedPlan,
            subscription_status: subStatus,
            subscription_end_date: periodEndISO,
            updated_at: new Date().toISOString(),
          })
          .eq("id", userId);
      } else if (transactionRef) {
        await supabase
          .from("subscriptions")
          .update({
            plan_type: resolvedPlan,
            status: subStatus,
            current_period_start: periodStartISO,
            current_period_end: periodEndISO,
            updated_at: new Date().toISOString(),
          })
          .eq("stripe_subscription_id", transactionRef);
      }
    } else if (eventType === "subscription.canceled" || eventType === "subscription.past_due") {
      const targetStatus = eventType === "subscription.canceled" ? "canceled" : "past_due";
      if (userId) {
        await supabase
          .from("subscriptions")
          .update({ status: targetStatus, updated_at: new Date().toISOString() })
          .eq("user_id", userId);
        await supabase
          .from("profiles")
          .update({ subscription_status: targetStatus, updated_at: new Date().toISOString() })
          .eq("id", userId);
      } else if (transactionRef) {
        await supabase
          .from("subscriptions")
          .update({ status: targetStatus, updated_at: new Date().toISOString() })
          .eq("stripe_subscription_id", transactionRef);
      }
    }

    return new Response(JSON.stringify({ received: true, eventType }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("paddle-webhook error:", err);
    return new Response(JSON.stringify({ error: err?.message || "Webhook error" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
