-- LifeTracker Deterministic Portfolio Demo Account Seed
-- Safe to run repeatedly on a local/staging Supabase instance.
-- Creates demo user demo@lifetracker.app if not yet present in auth.users.

DO $$
DECLARE
  v_demo_id UUID := '00000000-0000-4000-8000-00000000de01';
  v_goal_saas UUID := '11111111-1111-4000-8000-000000000001';
  v_goal_emergency UUID := '11111111-1111-4000-8000-000000000002';
  v_goal_fitness UUID := '11111111-1111-4000-8000-000000000003';
  v_proj_launch UUID := '22222222-2222-4000-8000-000000000001';
  v_acc_checking UUID := '33333333-3333-4000-8000-000000000001';
  v_acc_savings UUID := '33333333-3333-4000-8000-000000000002';
  v_acc_cash UUID := '33333333-3333-4000-8000-000000000003';
  v_cat_salary UUID;
  v_cat_groceries UUID;
  v_cat_dining UUID;
  v_cat_transport UUID;
  v_routine_morning UUID := '44444444-4444-4000-8000-000000000001';
  v_habit_run UUID := '55555555-5555-4000-8000-000000000001';
  v_habit_deep UUID := '55555555-5555-4000-8000-000000000002';
  v_habit_read UUID := '55555555-5555-4000-8000-000000000003';
  v_month_start DATE := date_trunc('month', CURRENT_DATE)::DATE;
BEGIN
  INSERT INTO auth.users (
    id,
    instance_id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  VALUES (
    v_demo_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'demo@lifetracker.app',
    crypt('LifeTrackerDemo!2026', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Alex Morgan"}'::jsonb,
    now(),
    now()
  )
  ON CONFLICT (id) DO NOTHING;

  UPDATE public.profiles
  SET
    full_name = 'Alex Morgan',
    timezone = 'America/New_York',
    currency = 'USD',
    theme = 'light',
    onboarding_completed = true,
    is_demo = true
  WHERE id = v_demo_id;

  SELECT id INTO v_cat_salary FROM public.finance_categories WHERE user_id = v_demo_id AND type = 'income' AND name = 'Salary';
  SELECT id INTO v_cat_groceries FROM public.finance_categories WHERE user_id = v_demo_id AND type = 'expense' AND name = 'Groceries';
  SELECT id INTO v_cat_dining FROM public.finance_categories WHERE user_id = v_demo_id AND type = 'expense' AND name = 'Dining';
  SELECT id INTO v_cat_transport FROM public.finance_categories WHERE user_id = v_demo_id AND type = 'expense' AND name = 'Transport';

  INSERT INTO public.goals (id, user_id, title, description, horizon, category, progress_mode, target_date)
  VALUES
    (v_goal_saas, v_demo_id, 'Ship LifeTracker Portfolio', 'Launch production-ready personal life management platform.', 'short_term', 'career', 'tasks', CURRENT_DATE + 30),
    (v_goal_emergency, v_demo_id, 'Build 6-Month Emergency Fund', 'Maintain liquid runway across high-yield savings.', 'long_term', 'finance', 'savings', CURRENT_DATE + 180),
    (v_goal_fitness, v_demo_id, 'Run Half Marathon', 'Complete structured 12-week endurance training block.', 'short_term', 'health', 'milestones', CURRENT_DATE + 60)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.projects (id, user_id, name, description, color, status, due_date)
  VALUES
    (v_proj_launch, v_demo_id, 'Q4 Launch', 'Core product polish, testing, and portfolio deployment.', '#2563EB', 'active', CURRENT_DATE + 21)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.tasks (user_id, project_id, goal_id, title, status, priority, position, due_at)
  VALUES
    (v_demo_id, v_proj_launch, v_goal_saas, 'Finalize Q4 Launch API review', 'in_progress', 'high', 1000, now() + interval '4 hours'),
    (v_demo_id, NULL, v_goal_emergency, 'Reconcile November dining budget', 'todo', 'medium', 2000, now() + interval '1 day'),
    (v_demo_id, v_proj_launch, v_goal_saas, 'Configure RLS policies & isolation suite', 'done', 'urgent', 3000, now() - interval '1 day'),
    (v_demo_id, v_proj_launch, v_goal_saas, 'Ship onboarding checklist copy', 'todo', 'medium', 4000, now() + interval '2 days')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.finance_accounts (id, user_id, name, account_type, initial_balance, current_balance, color)
  VALUES
    (v_acc_checking, v_demo_id, 'Primary Checking', 'checking', 5000.00, 8450.00, '#2563EB'),
    (v_acc_savings, v_demo_id, 'High-Yield Savings', 'savings', 13700.00, 14200.00, '#059669'),
    (v_acc_cash, v_demo_id, 'Cash Wallet', 'cash', 380.00, 380.00, '#475569')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.savings_goals (user_id, goal_id, account_id, name, target_amount, current_amount, target_date)
  VALUES
    (v_demo_id, v_goal_emergency, v_acc_savings, 'Emergency Fund', 18000.00, 14200.00, CURRENT_DATE + 180)
  ON CONFLICT DO NOTHING;

  IF v_cat_groceries IS NOT NULL AND v_cat_dining IS NOT NULL AND v_cat_transport IS NOT NULL THEN
    INSERT INTO public.budgets (user_id, category_id, month_date, limit_amount, alert_threshold_pct)
    VALUES
      (v_demo_id, v_cat_groceries, v_month_start, 600.00, 80),
      (v_demo_id, v_cat_dining, v_month_start, 450.00, 80),
      (v_demo_id, v_cat_transport, v_month_start, 300.00, 80)
    ON CONFLICT (user_id, category_id, month_date) DO NOTHING;
  END IF;

  INSERT INTO public.routines (id, user_id, name, time_of_day, position)
  VALUES (v_routine_morning, v_demo_id, 'Morning Routine', 'morning', 0)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.habits (id, user_id, routine_id, goal_id, name, category, frequency_type, grace_days_per_week)
  VALUES
    (v_habit_run, v_demo_id, v_routine_morning, v_goal_fitness, 'Morning Run 5km', 'health', 'daily', 1),
    (v_habit_deep, v_demo_id, v_routine_morning, v_goal_saas, 'Deep Work 90m', 'productivity', 'daily', 1),
    (v_habit_read, v_demo_id, NULL, NULL, 'Read 20 Pages', 'learning', 'daily', 1)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.habit_logs (user_id, habit_id, log_date, status)
  VALUES
    (v_demo_id, v_habit_run, CURRENT_DATE, 'completed'),
    (v_demo_id, v_habit_deep, CURRENT_DATE, 'completed')
  ON CONFLICT (habit_id, log_date) DO NOTHING;

  INSERT INTO public.calendar_events (user_id, title, category, starts_at, ends_at)
  VALUES
    (v_demo_id, 'Design Review', 'work', CURRENT_DATE + time '10:00', CURRENT_DATE + time '11:00'),
    (v_demo_id, 'Deep Work Block', 'work', CURRENT_DATE + time '14:00', CURRENT_DATE + time '16:00')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.ai_daily_insights (user_id, insight_date, factual_summary, narrative, suggestions)
  VALUES (
    v_demo_id,
    CURRENT_DATE,
    '{"tasksDueToday":3,"diningPctUsed":91,"habitConsistency30d":89}'::jsonb,
    'Dining spending is at 91% of your monthly cap while 3 high-priority launch tasks remain active.',
    '["Block 45m before noon for Q4 Launch API review","Keep dining under $38 for the rest of the month"]'::jsonb
  )
  ON CONFLICT (user_id, insight_date) DO NOTHING;
END $$;
