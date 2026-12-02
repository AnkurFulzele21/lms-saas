import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid Razorpay webhook signature" }, { status: 400 });
    }

    const payload = JSON.parse(rawBody);
    const event: string = payload.event || "";
    const supabase = createAdminClient();

    // 1. One-time course purchase succeeded
    if (event === "payment.captured") {
      const payment = payload.payload?.payment?.entity;
      const razorpayOrderId: string | undefined = payment?.order_id;
      const razorpayPaymentId: string | undefined = payment?.id;
      const method: string = payment?.method || "upi";

      if (razorpayOrderId) {
        const { data: order } = await supabase
          .from("orders")
          .update({
            status: "paid",
            razorpay_payment_id: razorpayPaymentId,
            payment_method: method,
            updated_at: new Date().toISOString(),
          })
          .eq("razorpay_order_id", razorpayOrderId)
          .select("id, user_id, course_id, amount_cents, discount_cents")
          .maybeSingle();

        if (order) {
          const { data: course } = await supabase
            .from("courses")
            .select("access_duration_days")
            .eq("id", order.course_id)
            .maybeSingle();

          const expiresAt = course?.access_duration_days
            ? new Date(Date.now() + course.access_duration_days * 86400_000).toISOString()
            : null;

          await supabase.from("enrollments").upsert(
            {
              user_id: order.user_id,
              course_id: order.course_id,
              order_id: order.id,
              amount_paid_cents: order.amount_cents,
              discount_cents: order.discount_cents,
              status: "paid",
              gateway: "razorpay",
              gateway_payment_id: razorpayPaymentId ?? null,
              expires_at: expiresAt,
            },
            { onConflict: "user_id,course_id" }
          );
        }
      }
    }

    // 2. Payment failed
    if (event === "payment.failed") {
      const payment = payload.payload?.payment?.entity;
      if (payment?.order_id) {
        await supabase
          .from("orders")
          .update({
            status: "failed",
            razorpay_payment_id: payment.id,
            payment_method: payment.method || "upi",
            updated_at: new Date().toISOString(),
          })
          .eq("razorpay_order_id", payment.order_id);
      }
    }

    // 3. Refund processed -> mark order refunded & revoke course access
    if (event === "refund.processed") {
      const refund = payload.payload?.refund?.entity;
      const paymentId: string | undefined = refund?.payment_id;
      if (paymentId) {
        const { data: order } = await supabase
          .from("orders")
          .update({ status: "refunded", updated_at: new Date().toISOString() })
          .eq("razorpay_payment_id", paymentId)
          .select("id, user_id, course_id")
          .maybeSingle();

        if (order) {
          await supabase
            .from("enrollments")
            .delete()
            .eq("user_id", order.user_id)
            .eq("course_id", order.course_id);
        }
      }
    }

    // 4. Recurring membership charged -> extend access
    if (event === "subscription.charged") {
      const sub = payload.payload?.subscription?.entity;
      if (sub?.id) {
        const periodEnd = sub.current_end
          ? new Date(sub.current_end * 1000).toISOString()
          : new Date(Date.now() + 30 * 86400_000).toISOString();
        await supabase
          .from("subscriptions")
          .update({ status: "active", current_period_end: periodEnd })
          .eq("razorpay_subscription_id", sub.id);
      }
    }

    // 5. Subscription halted / cancelled
    if (event === "subscription.halted" || event === "subscription.cancelled") {
      const sub = payload.payload?.subscription?.entity;
      if (sub?.id) {
        await supabase
          .from("subscriptions")
          .update({ status: event === "subscription.halted" ? "past_due" : "cancelled" })
          .eq("razorpay_subscription_id", sub.id);
      }
    }

    return NextResponse.json({ received: true, event });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook processing failed" },
      { status: 500 }
    );
  }
}
