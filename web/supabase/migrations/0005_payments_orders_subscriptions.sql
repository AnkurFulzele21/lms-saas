-- ============================================================================
-- Migration 0005: Webhook-Driven Payments, Orders, Subscriptions & GST Settings
-- ============================================================================

-- 1. Orders table (source of truth for every Razorpay / Stripe / Manual payment)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  stripe_session_id text unique,
  amount_cents integer not null default 0,
  discount_cents integer not null default 0,
  tax_cents integer not null default 0,
  coupon_code text,
  currency text not null default 'INR',
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunded')),
  payment_method text not null default 'upi',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_academy on public.orders(academy_id);
create index if not exists idx_orders_user on public.orders(user_id);

-- 2. Recurring Subscription Plans
create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies(id) on delete cascade,
  name text not null,
  interval text not null default 'monthly' check (interval in ('monthly', 'yearly')),
  price_cents integer not null default 0,
  currency text not null default 'INR',
  razorpay_plan_id text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Active Student Subscriptions
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references public.academies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid references public.subscription_plans(id) on delete set null,
  razorpay_subscription_id text unique,
  status text not null default 'active' check (status in ('active', 'past_due', 'cancelled')),
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz not null default (now() + interval '30 days'),
  created_at timestamptz not null default now()
);

-- 4. Link enrollments to orders
alter table public.enrollments
  add column if not exists order_id uuid references public.orders(id) on delete set null;

-- 5. Add GST / HSN-SAC fields to platform_settings
alter table public.platform_settings
  add column if not exists sac_code text not null default '999293',
  add column if not exists gst_percent integer not null default 18,
  add column if not exists gst_inclusive boolean not null default true;

-- RLS Policies
alter table public.orders enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.subscriptions enable row level security;

drop policy if exists "Students view own orders" on public.orders;
create policy "Students view own orders" on public.orders
  for select using (auth.uid() = user_id);

drop policy if exists "Students insert own pending orders" on public.orders;
create policy "Students insert own pending orders" on public.orders
  for insert with check (auth.uid() = user_id);

drop policy if exists "Academy owners manage orders" on public.orders;
create policy "Academy owners manage orders" on public.orders
  for all using (
    exists (select 1 from public.academies a where a.id = orders.academy_id and a.owner_id = auth.uid())
  ) with check (
    exists (select 1 from public.academies a where a.id = orders.academy_id and a.owner_id = auth.uid())
  );

drop policy if exists "Academy owners manage subscription_plans" on public.subscription_plans;
create policy "Academy owners manage subscription_plans" on public.subscription_plans
  for all using (
    exists (select 1 from public.academies a where a.id = subscription_plans.academy_id and a.owner_id = auth.uid())
  ) with check (
    exists (select 1 from public.academies a where a.id = subscription_plans.academy_id and a.owner_id = auth.uid())
  );

drop policy if exists "Public views active plans" on public.subscription_plans;
create policy "Public views active plans" on public.subscription_plans
  for select using (is_active = true);

drop policy if exists "Students view own subscriptions" on public.subscriptions;
create policy "Students view own subscriptions" on public.subscriptions
  for select using (auth.uid() = user_id);

drop policy if exists "Academy owners manage subscriptions" on public.subscriptions;
create policy "Academy owners manage subscriptions" on public.subscriptions
  for all using (
    exists (select 1 from public.academies a where a.id = subscriptions.academy_id and a.owner_id = auth.uid())
  ) with check (
    exists (select 1 from public.academies a where a.id = subscriptions.academy_id and a.owner_id = auth.uid())
  );

grant select, insert, update, delete on
  public.orders,
  public.subscription_plans,
  public.subscriptions
to authenticated;

grant select on public.subscription_plans to anon;
notify pgrst, 'reload schema';
