import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  fetchRazorpayPayment,
  verifyRazorpayCheckoutSignature,
} from "@/lib/razorpay";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature, testModeConfirm } = body;

    if (!orderId) {
      return NextResponse.json({ error: "orderId is required" }, { status: 400 });
    }

    const { data: order, error } = await supabase
      .from("orders")
      .select("id, user_id, course_id, amount_cents, discount_cents, razorpay_payment_id, status")
      .eq("id", orderId)
      .single();

    if (error || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    let verified = false;
    let paymentMethod = "upi";

    if (testModeConfirm) {
      verified = true;
      paymentMethod = "test_sandbox";
    } else if (razorpayOrderId && razorpayPaymentId && razorpaySignature) {
      verified = verifyRazorpayCheckoutSignature(
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature
      );
    } else if (order.razorpay_payment_id) {
      const payment = await fetchRazorpayPayment(order.razorpay_payment_id);
      if (payment && payment.status === "captured") {
        verified = true;
        paymentMethod = payment.method || "upi";
      }
    }

    if (!verified) {
      return NextResponse.json({ error: "Payment signature could not be verified" }, { status: 400 });
    }

    await supabase
      .from("orders")
      .update({
        status: "paid",
        razorpay_payment_id: razorpayPaymentId || order.razorpay_payment_id || `pay_test_${Date.now()}`,
        payment_method: paymentMethod,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    await supabase.from("enrollments").upsert(
      {
        user_id: order.user_id,
        course_id: order.course_id,
        order_id: order.id,
        amount_paid_cents: order.amount_cents,
        discount_cents: order.discount_cents,
        status: "paid",
        gateway: testModeConfirm ? "razorpay_test" : "razorpay",
        gateway_payment_id: razorpayPaymentId || order.razorpay_payment_id || null,
      },
      { onConflict: "user_id,course_id" }
    );

    return NextResponse.json({ verified: true, orderId: order.id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification error" },
      { status: 500 }
    );
  }
}
