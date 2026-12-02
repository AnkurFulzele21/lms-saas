import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createRazorpayOrder, getRazorpayConfig } from "@/lib/razorpay";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    const limit = checkRateLimit(`create-order:${ip}`, 15, 60_000);
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many checkout requests. Please wait a minute." }, { status: 429 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Authentication required before checkout" }, { status: 401 });
    }

    const body = await request.json();
    const courseId = String(body.courseId || "");
    const couponCode = body.couponCode ? String(body.couponCode).trim().toUpperCase() : null;

    if (!courseId) {
      return NextResponse.json({ error: "courseId is required" }, { status: 400 });
    }

    const { data: course, error: courseErr } = await supabase
      .from("courses")
      .select("id, academy_id, title, slug, price_cents, sale_price_cents, currency, access_duration_days")
      .eq("id", courseId)
      .single();

    if (courseErr || !course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    const basePriceCents =
      course.sale_price_cents !== null && course.sale_price_cents !== undefined
        ? course.sale_price_cents
        : course.price_cents;

    let discountCents = 0;
    let appliedCode: string | null = null;

    if (couponCode) {
      const { data: coupon } = await supabase
        .from("coupons")
        .select("*")
        .eq("academy_id", course.academy_id)
        .eq("code", couponCode)
        .eq("is_active", true)
        .maybeSingle();

      if (coupon) {
        const validScope = coupon.scope === "all" || coupon.course_id === course.id;
        const validUses = !coupon.max_uses || coupon.current_uses < coupon.max_uses;
        const validExpiry = !coupon.expires_at || new Date(coupon.expires_at).getTime() > Date.now();
        if (validScope && validUses && validExpiry) {
          discountCents =
            coupon.discount_type === "percent"
              ? Math.round((basePriceCents * coupon.discount_value) / 100)
              : coupon.discount_value * 100;
          discountCents = Math.min(basePriceCents, discountCents);
          appliedCode = coupon.code;
        }
      }
    }

    const finalAmountCents = Math.max(0, basePriceCents - discountCents);
    const currency = (course.currency || "INR").toUpperCase();

    // Free course (or 100% off coupon): unlock immediately without gateway
    if (finalAmountCents === 0) {
      const { data: freeOrder } = await supabase
        .from("orders")
        .insert({
          academy_id: course.academy_id,
          user_id: user.id,
          course_id: course.id,
          amount_cents: 0,
          discount_cents: discountCents,
          coupon_code: appliedCode,
          currency,
          status: "paid",
          payment_method: "free",
        })
        .select("id")
        .single();

      const expiresAt = course.access_duration_days
        ? new Date(Date.now() + course.access_duration_days * 86400_000).toISOString()
        : null;

      await supabase.from("enrollments").upsert(
        {
          user_id: user.id,
          course_id: course.id,
          order_id: freeOrder?.id ?? null,
          amount_paid_cents: 0,
          discount_cents: discountCents,
          status: "paid",
          gateway: "free",
          expires_at: expiresAt,
        },
        { onConflict: "user_id,course_id" }
      );

      return NextResponse.json({
        freeUnlocked: true,
        orderId: freeOrder?.id,
        courseSlug: course.slug,
      });
    }

    // Create pending order in Supabase
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .insert({
        academy_id: course.academy_id,
        user_id: user.id,
        course_id: course.id,
        amount_cents: finalAmountCents,
        discount_cents: discountCents,
        coupon_code: appliedCode,
        currency,
        status: "pending",
        payment_method: "razorpay",
      })
      .select("id")
      .single();

    if (orderErr || !order) {
      return NextResponse.json(
        { error: orderErr?.message || "Failed to create pending order" },
        { status: 500 }
      );
    }

    const { keyId, isConfigured } = getRazorpayConfig();
    if (!isConfigured) {
      return NextResponse.json({
        testMode: true,
        orderId: order.id,
        amount: finalAmountCents,
        currency,
        courseTitle: course.title,
        courseSlug: course.slug,
      });
    }

    const rzpOrder = await createRazorpayOrder({
      amountSubunits: finalAmountCents,
      currency,
      receipt: order.id.slice(0, 36),
      notes: {
        order_id: order.id,
        user_id: user.id,
        course_id: course.id,
      },
    });

    if (rzpOrder) {
      await supabase
        .from("orders")
        .update({ razorpay_order_id: rzpOrder.id })
        .eq("id", order.id);
    }

    return NextResponse.json({
      testMode: false,
      orderId: order.id,
      razorpayOrderId: rzpOrder?.id,
      amount: finalAmountCents,
      currency,
      keyId,
      courseTitle: course.title,
      courseSlug: course.slug,
      userEmail: user.email,
      userName: (user.user_metadata?.full_name as string) || "",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Order creation error" },
      { status: 500 }
    );
  }
}
