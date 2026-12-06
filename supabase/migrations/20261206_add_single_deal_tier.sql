-- ============================================================
-- Migration: Add single_deal (90-Day Pass) support for Paddle Billing v2
-- ============================================================

-- 1. Include 'single_deal' in subscriptions.plan_type check constraint
ALTER TABLE subscriptions DROP CONSTRAINT IF EXISTS subscriptions_plan_type_check;
ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_plan_type_check
  CHECK (plan_type IN ('free', 'pro', 'standard', 'business', 'dataroom', 'single_deal'));

-- 2. Update activate_user_subscription RPC to grant 90 days for single_deal / one_time
CREATE OR REPLACE FUNCTION activate_user_subscription(
  p_user_id TEXT,
  p_plan_type TEXT,
  p_billing_cycle TEXT DEFAULT 'monthly',
  p_transaction_ref TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_days INTEGER;
  v_start_date TIMESTAMPTZ := NOW();
  v_end_date TIMESTAMPTZ;
  v_resolved_plan TEXT;
BEGIN
  v_resolved_plan := CASE
    WHEN p_plan_type = 'standard' THEN 'pro'
    ELSE p_plan_type
  END;

  IF v_resolved_plan = 'single_deal' OR p_billing_cycle = 'one_time' THEN
    v_days := 90;
  ELSIF p_billing_cycle = 'annual' OR p_billing_cycle = 'yearly' THEN
    v_days := 365;
  ELSE
    v_days := 30;
  END IF;

  v_end_date := v_start_date + (v_days || ' days')::INTERVAL;

  INSERT INTO subscriptions (
    user_id,
    plan_type,
    status,
    stripe_subscription_id,
    current_period_start,
    current_period_end,
    created_at,
    updated_at
  )
  VALUES (
    p_user_id,
    v_resolved_plan,
    'active',
    p_transaction_ref,
    v_start_date,
    v_end_date,
    NOW(),
    NOW()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    plan_type = EXCLUDED.plan_type,
    status = 'active',
    stripe_subscription_id = EXCLUDED.stripe_subscription_id,
    current_period_start = EXCLUDED.current_period_start,
    current_period_end = EXCLUDED.current_period_end,
    updated_at = NOW();

  UPDATE public.profiles
  SET
    tier = v_resolved_plan,
    subscription_status = 'active',
    subscription_end_date = v_end_date,
    updated_at = NOW()
  WHERE id::text = p_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'plan_type', v_resolved_plan,
    'days_unlocked', v_days,
    'current_period_start', v_start_date,
    'current_period_end', v_end_date
  );
END;
$$;

-- 3. Include 'single_deal' in can_user_upload active paid tier check
CREATE OR REPLACE FUNCTION can_user_upload(p_user_id TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  v_plan_type TEXT;
  v_status TEXT;
  v_end_date TIMESTAMPTZ;
  v_trial_end TIMESTAMPTZ;
BEGIN
  SELECT plan_type, status, current_period_end, trial_end
  INTO v_plan_type, v_status, v_end_date, v_trial_end
  FROM subscriptions
  WHERE user_id = p_user_id;

  IF v_plan_type IS NULL THEN
    v_plan_type := 'free';
  END IF;

  IF v_end_date IS NOT NULL AND CURRENT_TIMESTAMP > v_end_date THEN
    v_plan_type := 'free';
  END IF;

  IF v_plan_type IN ('pro', 'standard', 'business', 'dataroom', 'single_deal') AND v_status = 'active' THEN
    RETURN TRUE;
  END IF;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
