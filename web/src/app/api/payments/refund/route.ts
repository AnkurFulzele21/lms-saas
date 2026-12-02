import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { refundRazorpayPayment } from "@/lib/razorpay";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { orderId } = await request.json();
    if (!orderId) {
      return NextResponse.json({ error: "orderId is required" }, { status: 400 });
    }

    const { data: order, error } = await supabase
      .from("orders")
      .select("id, user_id, course_id, razorpay_payment_id, amount_cents")
      .eq("id", orderId)
      .single();

    if (error || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.razorpay_payment_id && !order.razorpay_payment_id.startsWith("pay_test_")) {
      await refundRazorpayPayment(order.razorpay_payment_id, order.amount_cents);
    }

    await supabase
      .from("orders")
      .update({ status: "refunded", updated_at: new Date().toISOString() })
      .eq("id", order.id);

    // Automatically revoke course access upon refund
    await supabase
      .from("enrollments")
      .delete()
      .eq("user_id", order.user_id)
      .eq("course_id", order.course_id);

    return NextResponse.json({ refunded: true, orderId: order.id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Refund error" },
      { status: 500 }
    );
  }
}
