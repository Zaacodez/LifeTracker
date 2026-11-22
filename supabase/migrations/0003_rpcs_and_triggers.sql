-- LifeTracker Auth Provisioning Trigger & Atomic Financial RPCs

-- ============================================================================
-- 1. NEW USER PROVISIONING TRIGGER
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
BEGIN
  v_full_name := COALESCE(NEW.raw_user_meta_data ->> 'full_name', '');

  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, v_full_name)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.dashboard_layouts (user_id, widget_key, position, is_visible)
  VALUES
    (NEW.id, 'kpi_summary', 0, true),
    (NEW.id, 'ai_daily_brief', 1, true),
    (NEW.id, 'today_tasks', 2, true),
    (NEW.id, 'today_habits', 3, true),
    (NEW.id, 'upcoming_schedule', 4, true),
    (NEW.id, 'finance_pulse', 5, true),
    (NEW.id, 'goal_progress', 6, true)
  ON CONFLICT (user_id, widget_key) DO NOTHING;

  INSERT INTO public.finance_categories (user_id, name, type, icon, color, is_default)
  VALUES
    (NEW.id, 'Salary', 'income', 'briefcase', '#059669', true),
    (NEW.id, 'Freelance', 'income', 'laptop', '#059669', true),
    (NEW.id, 'Housing', 'expense', 'home', '#475569', true),
    (NEW.id, 'Groceries', 'expense', 'shopping-cart', '#2563EB', true),
    (NEW.id, 'Dining', 'expense', 'utensils', '#D97706', true),
    (NEW.id, 'Transport', 'expense', 'car', '#475569', true),
    (NEW.id, 'Utilities', 'expense', 'zap', '#475569', true),
    (NEW.id, 'Entertainment', 'expense', 'film', '#64748B', true),
    (NEW.id, 'Health', 'expense', 'heart-pulse', '#059669', true),
    (NEW.id, 'Shopping', 'expense', 'shopping-bag', '#64748B', true)
  ON CONFLICT (user_id, type, name) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 2. ATOMIC INCOME / EXPENSE TRANSACTION RPC (SECURITY INVOKER)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.record_transaction(
  p_account_id UUID,
  p_type TEXT,
  p_amount NUMERIC(15, 2),
  p_occurred_on DATE,
  p_category_id UUID DEFAULT NULL,
  p_merchant TEXT DEFAULT '',
  p_notes TEXT DEFAULT '',
  p_savings_goal_id UUID DEFAULT NULL,
  p_debt_id UUID DEFAULT NULL,
  p_recurring_id UUID DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS public.transactions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_existing public.transactions;
  v_tx public.transactions;
  v_month_start DATE;
  v_budget RECORD;
  v_spent NUMERIC(15, 2);
  v_pct NUMERIC;
  v_cat_name TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_type NOT IN ('income', 'expense') THEN
    RAISE EXCEPTION 'record_transaction supports only income or expense';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Transaction amount must be greater than zero';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.transactions
    WHERE user_id = v_user_id AND idempotency_key = p_idempotency_key;

    IF FOUND THEN
      RETURN v_existing;
    END IF;
  END IF;

  -- Lock & verify account ownership
  PERFORM 1 FROM public.finance_accounts
  WHERE id = p_account_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Account not found or access denied';
  END IF;

  INSERT INTO public.transactions (
    user_id,
    account_id,
    category_id,
    recurring_id,
    savings_goal_id,
    debt_id,
    type,
    amount,
    occurred_on,
    merchant,
    notes,
    idempotency_key
  )
  VALUES (
    v_user_id,
    p_account_id,
    p_category_id,
    p_recurring_id,
    p_savings_goal_id,
    p_debt_id,
    p_type,
    p_amount,
    p_occurred_on,
    COALESCE(p_merchant, ''),
    COALESCE(p_notes, ''),
    p_idempotency_key
  )
  RETURNING * INTO v_tx;

  UPDATE public.finance_accounts
  SET current_balance = current_balance + CASE WHEN p_type = 'income' THEN p_amount ELSE -p_amount END
  WHERE id = p_account_id AND user_id = v_user_id;

  IF p_savings_goal_id IS NOT NULL THEN
    UPDATE public.savings_goals
    SET
      current_amount = current_amount + p_amount,
      status = CASE WHEN current_amount + p_amount >= target_amount THEN 'completed' ELSE status END
    WHERE id = p_savings_goal_id AND user_id = v_user_id;
  END IF;

  IF p_debt_id IS NOT NULL THEN
    UPDATE public.debts
    SET
      remaining_amount = GREATEST(0, remaining_amount - p_amount),
      status = CASE WHEN GREATEST(0, remaining_amount - p_amount) = 0 THEN 'paid_off' ELSE 'active' END
    WHERE id = p_debt_id AND user_id = v_user_id;
  END IF;

  -- Check monthly budget threshold for expenses
  IF p_type = 'expense' AND p_category_id IS NOT NULL THEN
    v_month_start := date_trunc('month', p_occurred_on)::DATE;

    SELECT b.*, c.name AS category_name
    INTO v_budget
    FROM public.budgets b
    JOIN public.finance_categories c ON c.id = b.category_id
    WHERE b.user_id = v_user_id
      AND b.category_id = p_category_id
      AND b.month_date = v_month_start;

    IF FOUND THEN
      SELECT COALESCE(SUM(amount), 0) INTO v_spent
      FROM public.transactions
      WHERE user_id = v_user_id
        AND category_id = p_category_id
        AND type = 'expense'
        AND occurred_on >= v_month_start
        AND occurred_on < (v_month_start + interval '1 month')::DATE;

      v_pct := ROUND((v_spent / v_budget.limit_amount) * 100, 1);
      v_cat_name := v_budget.category_name;

      IF v_pct >= 100 THEN
        INSERT INTO public.notifications (user_id, category, title, body, action_url, dedupe_key)
        VALUES (
          v_user_id,
          'budget_alert',
          v_cat_name || ' budget exceeded',
          'Monthly spending reached ' || v_pct::TEXT || '% of your limit.',
          '/finance',
          'budget:' || p_category_id::TEXT || ':' || to_char(v_month_start, 'YYYY-MM') || ':100'
        )
        ON CONFLICT (user_id, dedupe_key) DO NOTHING;
      ELSIF v_pct >= v_budget.alert_threshold_pct THEN
        INSERT INTO public.notifications (user_id, category, title, body, action_url, dedupe_key)
        VALUES (
          v_user_id,
          'budget_alert',
          v_cat_name || ' budget nearing limit',
          'Monthly spending reached ' || v_pct::TEXT || '% of your budget.',
          '/finance',
          'budget:' || p_category_id::TEXT || ':' || to_char(v_month_start, 'YYYY-MM') || ':warn'
        )
        ON CONFLICT (user_id, dedupe_key) DO NOTHING;
      END IF;
    END IF;
  END IF;

  RETURN v_tx;
END;
$$;

-- ============================================================================
-- 3. ATOMIC ACCOUNT TRANSFER RPC (SECURITY INVOKER)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_account_transfer(
  p_from_account_id UUID,
  p_to_account_id UUID,
  p_amount NUMERIC(15, 2),
  p_occurred_on DATE,
  p_notes TEXT DEFAULT '',
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS TABLE (out_transaction_id UUID, in_transaction_id UUID)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_out_id UUID;
  v_in_id UUID;
  v_out_key TEXT;
  v_in_key TEXT;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_from_account_id = p_to_account_id THEN
    RAISE EXCEPTION 'Source and destination accounts must differ';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Transfer amount must be greater than zero';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    v_out_key := p_idempotency_key || ':out';
    v_in_key := p_idempotency_key || ':in';

    SELECT id, transfer_pair_id INTO v_out_id, v_in_id
    FROM public.transactions
    WHERE user_id = v_user_id AND idempotency_key = v_out_key;

    IF FOUND THEN
      RETURN QUERY SELECT v_out_id, v_in_id;
      RETURN;
    END IF;
  END IF;

  -- Lock both accounts in deterministic UUID order to avoid deadlocks
  PERFORM 1 FROM public.finance_accounts
  WHERE id IN (p_from_account_id, p_to_account_id) AND user_id = v_user_id
  ORDER BY id
  FOR UPDATE;

  IF (SELECT COUNT(*) FROM public.finance_accounts WHERE id IN (p_from_account_id, p_to_account_id) AND user_id = v_user_id) <> 2 THEN
    RAISE EXCEPTION 'Account not found or access denied';
  END IF;

  INSERT INTO public.transactions (
    user_id, account_id, type, transfer_direction, amount, occurred_on, merchant, notes, idempotency_key
  )
  VALUES (
    v_user_id, p_from_account_id, 'transfer', 'out', p_amount, p_occurred_on, 'Wallet Transfer', COALESCE(p_notes, ''), v_out_key
  )
  RETURNING id INTO v_out_id;

  INSERT INTO public.transactions (
    user_id, account_id, type, transfer_direction, transfer_pair_id, amount, occurred_on, merchant, notes, idempotency_key
  )
  VALUES (
    v_user_id, p_to_account_id, 'transfer', 'in', v_out_id, p_amount, p_occurred_on, 'Wallet Transfer', COALESCE(p_notes, ''), v_in_key
  )
  RETURNING id INTO v_in_id;

  UPDATE public.transactions
  SET transfer_pair_id = v_in_id
  WHERE id = v_out_id AND user_id = v_user_id;

  UPDATE public.finance_accounts
  SET current_balance = current_balance - p_amount
  WHERE id = p_from_account_id AND user_id = v_user_id;

  UPDATE public.finance_accounts
  SET current_balance = current_balance + p_amount
  WHERE id = p_to_account_id AND user_id = v_user_id;

  RETURN QUERY SELECT v_out_id, v_in_id;
END;
$$;

-- ============================================================================
-- 4. ATOMIC TRANSACTION DELETION & REVERSAL RPC (SECURITY INVOKER)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.delete_transaction_atomic(p_transaction_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_tx public.transactions;
  v_pair public.transactions;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_tx
  FROM public.transactions
  WHERE id = p_transaction_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaction not found';
  END IF;

  IF v_tx.type = 'transfer' THEN
    IF v_tx.transfer_pair_id IS NOT NULL THEN
      SELECT * INTO v_pair
      FROM public.transactions
      WHERE id = v_tx.transfer_pair_id AND user_id = v_user_id
      FOR UPDATE;
    END IF;

    UPDATE public.finance_accounts
    SET current_balance = current_balance + CASE WHEN v_tx.transfer_direction = 'out' THEN v_tx.amount ELSE -v_tx.amount END
    WHERE id = v_tx.account_id AND user_id = v_user_id;

    IF v_pair.id IS NOT NULL THEN
      UPDATE public.finance_accounts
      SET current_balance = current_balance + CASE WHEN v_pair.transfer_direction = 'out' THEN v_pair.amount ELSE -v_pair.amount END
      WHERE id = v_pair.account_id AND user_id = v_user_id;
    END IF;

    DELETE FROM public.transactions
    WHERE user_id = v_user_id AND id IN (v_tx.id, v_pair.id);
    RETURN;
  END IF;

  UPDATE public.finance_accounts
  SET current_balance = current_balance + CASE WHEN v_tx.type = 'income' THEN -v_tx.amount ELSE v_tx.amount END
  WHERE id = v_tx.account_id AND user_id = v_user_id;

  IF v_tx.savings_goal_id IS NOT NULL THEN
    UPDATE public.savings_goals
    SET current_amount = GREATEST(0, current_amount - v_tx.amount)
    WHERE id = v_tx.savings_goal_id AND user_id = v_user_id;
  END IF;

  IF v_tx.debt_id IS NOT NULL THEN
    UPDATE public.debts
    SET
      remaining_amount = remaining_amount + v_tx.amount,
      status = 'active'
    WHERE id = v_tx.debt_id AND user_id = v_user_id;
  END IF;

  DELETE FROM public.transactions WHERE id = v_tx.id AND user_id = v_user_id;
END;
$$;

-- ============================================================================
-- 5. ACCOUNT RECONCILIATION HELPER (SECURITY INVOKER)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.reconcile_account_balance(p_account_id UUID)
RETURNS TABLE (
  account_id UUID,
  stored_balance NUMERIC(15, 2),
  computed_balance NUMERIC(15, 2),
  is_reconciled BOOLEAN
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_acc public.finance_accounts;
  v_delta NUMERIC(15, 2);
  v_computed NUMERIC(15, 2);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_acc
  FROM public.finance_accounts
  WHERE id = p_account_id AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Account not found';
  END IF;

  SELECT COALESCE(SUM(
    CASE
      WHEN type = 'income' THEN amount
      WHEN type = 'expense' THEN -amount
      WHEN type = 'transfer' AND transfer_direction = 'in' THEN amount
      WHEN type = 'transfer' AND transfer_direction = 'out' THEN -amount
      ELSE 0
    END
  ), 0.00) INTO v_delta
  FROM public.transactions
  WHERE account_id = p_account_id AND user_id = v_user_id;

  v_computed := v_acc.initial_balance + v_delta;

  RETURN QUERY SELECT v_acc.id, v_acc.current_balance, v_computed, (v_acc.current_balance = v_computed);
END;
$$;
