-- LifeTracker Mandatory Row Level Security (RLS) Policies
-- Every table enables BOTH ENABLE ROW LEVEL SECURITY and FORCE ROW LEVEL SECURITY
-- All policies use (select auth.uid()) for PostgreSQL initPlan optimization.

-- ============================================================================
-- 1. ENABLE & FORCE ROW LEVEL SECURITY ON ALL 28 TABLES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE public.dashboard_layouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dashboard_layouts FORCE ROW LEVEL SECURITY;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications FORCE ROW LEVEL SECURITY;

ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals FORCE ROW LEVEL SECURITY;

ALTER TABLE public.goal_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_milestones FORCE ROW LEVEL SECURITY;

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects FORCE ROW LEVEL SECURITY;

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks FORCE ROW LEVEL SECURITY;

ALTER TABLE public.task_subtasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_subtasks FORCE ROW LEVEL SECURITY;

ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags FORCE ROW LEVEL SECURITY;

ALTER TABLE public.task_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_tags FORCE ROW LEVEL SECURITY;

ALTER TABLE public.task_dependencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_dependencies FORCE ROW LEVEL SECURITY;

ALTER TABLE public.time_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_entries FORCE ROW LEVEL SECURITY;

ALTER TABLE public.finance_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_accounts FORCE ROW LEVEL SECURITY;

ALTER TABLE public.finance_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_categories FORCE ROW LEVEL SECURITY;

ALTER TABLE public.recurring_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_transactions FORCE ROW LEVEL SECURITY;

ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_goals FORCE ROW LEVEL SECURITY;

ALTER TABLE public.debts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debts FORCE ROW LEVEL SECURITY;

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions FORCE ROW LEVEL SECURITY;

ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets FORCE ROW LEVEL SECURITY;

ALTER TABLE public.routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routines FORCE ROW LEVEL SECURITY;

ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habits FORCE ROW LEVEL SECURITY;

ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_logs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events FORCE ROW LEVEL SECURITY;

ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations FORCE ROW LEVEL SECURITY;

ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages FORCE ROW LEVEL SECURITY;

ALTER TABLE public.ai_action_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_action_proposals FORCE ROW LEVEL SECURITY;

ALTER TABLE public.ai_daily_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_daily_insights FORCE ROW LEVEL SECURITY;

ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_logs FORCE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. PROFILES (keyed by id = auth.uid())
-- ============================================================================

CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated USING ((select auth.uid()) = id);

CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "profiles_delete_own" ON public.profiles
  FOR DELETE TO authenticated USING ((select auth.uid()) = id);

-- ============================================================================
-- 3. CORE TABLES
-- ============================================================================

CREATE POLICY "dashboard_layouts_select_own" ON public.dashboard_layouts
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "dashboard_layouts_insert_own" ON public.dashboard_layouts
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "dashboard_layouts_update_own" ON public.dashboard_layouts
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "dashboard_layouts_delete_own" ON public.dashboard_layouts
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "notifications_select_own" ON public.notifications
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "notifications_insert_own" ON public.notifications
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "notifications_update_own" ON public.notifications
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "notifications_delete_own" ON public.notifications
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- ============================================================================
-- 4. GOALS & MILESTONES (with cross-table ownership checks)
-- ============================================================================

CREATE POLICY "goals_select_own" ON public.goals
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "goals_insert_own" ON public.goals
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "goals_update_own" ON public.goals
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "goals_delete_own" ON public.goals
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "goal_milestones_select_own" ON public.goal_milestones
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "goal_milestones_insert_own" ON public.goal_milestones
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = (select auth.uid())
    )
  );
CREATE POLICY "goal_milestones_update_own" ON public.goal_milestones
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = (select auth.uid())
    )
  );
CREATE POLICY "goal_milestones_delete_own" ON public.goal_milestones
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- ============================================================================
-- 5. TASKS, PROJECTS, TAGS, DEPENDENCIES, TIME ENTRIES
-- ============================================================================

CREATE POLICY "projects_select_own" ON public.projects
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "projects_insert_own" ON public.projects
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "projects_update_own" ON public.projects
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "projects_delete_own" ON public.projects
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "tasks_select_own" ON public.tasks
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "tasks_insert_own" ON public.tasks
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND (project_id IS NULL OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.user_id = (select auth.uid())))
    AND (goal_id IS NULL OR EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = (select auth.uid())))
  );
CREATE POLICY "tasks_update_own" ON public.tasks
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND (project_id IS NULL OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.user_id = (select auth.uid())))
    AND (goal_id IS NULL OR EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = (select auth.uid())))
  );
CREATE POLICY "tasks_delete_own" ON public.tasks
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "task_subtasks_select_own" ON public.task_subtasks
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "task_subtasks_insert_own" ON public.task_subtasks
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.user_id = (select auth.uid()))
  );
CREATE POLICY "task_subtasks_update_own" ON public.task_subtasks
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.user_id = (select auth.uid()))
  );
CREATE POLICY "task_subtasks_delete_own" ON public.task_subtasks
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "tags_select_own" ON public.tags
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "tags_insert_own" ON public.tags
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "tags_update_own" ON public.tags
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "tags_delete_own" ON public.tags
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "task_tags_select_own" ON public.task_tags
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "task_tags_insert_own" ON public.task_tags
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.user_id = (select auth.uid()))
    AND EXISTS (SELECT 1 FROM public.tags tg WHERE tg.id = tag_id AND tg.user_id = (select auth.uid()))
  );
CREATE POLICY "task_tags_update_own" ON public.task_tags
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.user_id = (select auth.uid()))
    AND EXISTS (SELECT 1 FROM public.tags tg WHERE tg.id = tag_id AND tg.user_id = (select auth.uid()))
  );
CREATE POLICY "task_tags_delete_own" ON public.task_tags
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "task_dependencies_select_own" ON public.task_dependencies
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "task_dependencies_insert_own" ON public.task_dependencies
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.tasks t1 WHERE t1.id = task_id AND t1.user_id = (select auth.uid()))
    AND EXISTS (SELECT 1 FROM public.tasks t2 WHERE t2.id = depends_on_task_id AND t2.user_id = (select auth.uid()))
  );
CREATE POLICY "task_dependencies_update_own" ON public.task_dependencies
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.tasks t1 WHERE t1.id = task_id AND t1.user_id = (select auth.uid()))
    AND EXISTS (SELECT 1 FROM public.tasks t2 WHERE t2.id = depends_on_task_id AND t2.user_id = (select auth.uid()))
  );
CREATE POLICY "task_dependencies_delete_own" ON public.task_dependencies
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "time_entries_select_own" ON public.time_entries
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "time_entries_insert_own" ON public.time_entries
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.user_id = (select auth.uid()))
  );
CREATE POLICY "time_entries_update_own" ON public.time_entries
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.user_id = (select auth.uid()))
  );
CREATE POLICY "time_entries_delete_own" ON public.time_entries
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- ============================================================================
-- 6. PERSONAL FINANCE TABLES
-- ============================================================================

CREATE POLICY "finance_accounts_select_own" ON public.finance_accounts
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "finance_accounts_insert_own" ON public.finance_accounts
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "finance_accounts_update_own" ON public.finance_accounts
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "finance_accounts_delete_own" ON public.finance_accounts
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "finance_categories_select_own" ON public.finance_categories
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "finance_categories_insert_own" ON public.finance_categories
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "finance_categories_update_own" ON public.finance_categories
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "finance_categories_delete_own" ON public.finance_categories
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "recurring_transactions_select_own" ON public.recurring_transactions
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "recurring_transactions_insert_own" ON public.recurring_transactions
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.finance_accounts a WHERE a.id = account_id AND a.user_id = (select auth.uid()))
    AND (category_id IS NULL OR EXISTS (SELECT 1 FROM public.finance_categories c WHERE c.id = category_id AND c.user_id = (select auth.uid())))
  );
CREATE POLICY "recurring_transactions_update_own" ON public.recurring_transactions
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.finance_accounts a WHERE a.id = account_id AND a.user_id = (select auth.uid()))
    AND (category_id IS NULL OR EXISTS (SELECT 1 FROM public.finance_categories c WHERE c.id = category_id AND c.user_id = (select auth.uid())))
  );
CREATE POLICY "recurring_transactions_delete_own" ON public.recurring_transactions
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "savings_goals_select_own" ON public.savings_goals
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "savings_goals_insert_own" ON public.savings_goals
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND (goal_id IS NULL OR EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = (select auth.uid())))
    AND (account_id IS NULL OR EXISTS (SELECT 1 FROM public.finance_accounts a WHERE a.id = account_id AND a.user_id = (select auth.uid())))
  );
CREATE POLICY "savings_goals_update_own" ON public.savings_goals
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND (goal_id IS NULL OR EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = (select auth.uid())))
    AND (account_id IS NULL OR EXISTS (SELECT 1 FROM public.finance_accounts a WHERE a.id = account_id AND a.user_id = (select auth.uid())))
  );
CREATE POLICY "savings_goals_delete_own" ON public.savings_goals
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "debts_select_own" ON public.debts
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "debts_insert_own" ON public.debts
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "debts_update_own" ON public.debts
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "debts_delete_own" ON public.debts
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "transactions_select_own" ON public.transactions
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "transactions_insert_own" ON public.transactions
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.finance_accounts a WHERE a.id = account_id AND a.user_id = (select auth.uid()))
    AND (category_id IS NULL OR EXISTS (SELECT 1 FROM public.finance_categories c WHERE c.id = category_id AND c.user_id = (select auth.uid())))
    AND (savings_goal_id IS NULL OR EXISTS (SELECT 1 FROM public.savings_goals s WHERE s.id = savings_goal_id AND s.user_id = (select auth.uid())))
    AND (debt_id IS NULL OR EXISTS (SELECT 1 FROM public.debts d WHERE d.id = debt_id AND d.user_id = (select auth.uid())))
  );
CREATE POLICY "transactions_update_own" ON public.transactions
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.finance_accounts a WHERE a.id = account_id AND a.user_id = (select auth.uid()))
    AND (category_id IS NULL OR EXISTS (SELECT 1 FROM public.finance_categories c WHERE c.id = category_id AND c.user_id = (select auth.uid())))
    AND (savings_goal_id IS NULL OR EXISTS (SELECT 1 FROM public.savings_goals s WHERE s.id = savings_goal_id AND s.user_id = (select auth.uid())))
    AND (debt_id IS NULL OR EXISTS (SELECT 1 FROM public.debts d WHERE d.id = debt_id AND d.user_id = (select auth.uid())))
  );
CREATE POLICY "transactions_delete_own" ON public.transactions
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "budgets_select_own" ON public.budgets
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "budgets_insert_own" ON public.budgets
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.finance_categories c WHERE c.id = category_id AND c.user_id = (select auth.uid()))
  );
CREATE POLICY "budgets_update_own" ON public.budgets
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.finance_categories c WHERE c.id = category_id AND c.user_id = (select auth.uid()))
  );
CREATE POLICY "budgets_delete_own" ON public.budgets
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- ============================================================================
-- 7. HABITS & ROUTINES
-- ============================================================================

CREATE POLICY "routines_select_own" ON public.routines
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "routines_insert_own" ON public.routines
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "routines_update_own" ON public.routines
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "routines_delete_own" ON public.routines
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "habits_select_own" ON public.habits
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "habits_insert_own" ON public.habits
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND (routine_id IS NULL OR EXISTS (SELECT 1 FROM public.routines r WHERE r.id = routine_id AND r.user_id = (select auth.uid())))
    AND (goal_id IS NULL OR EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = (select auth.uid())))
  );
CREATE POLICY "habits_update_own" ON public.habits
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND (routine_id IS NULL OR EXISTS (SELECT 1 FROM public.routines r WHERE r.id = routine_id AND r.user_id = (select auth.uid())))
    AND (goal_id IS NULL OR EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = (select auth.uid())))
  );
CREATE POLICY "habits_delete_own" ON public.habits
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "habit_logs_select_own" ON public.habit_logs
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "habit_logs_insert_own" ON public.habit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.habits h WHERE h.id = habit_id AND h.user_id = (select auth.uid()))
  );
CREATE POLICY "habit_logs_update_own" ON public.habit_logs
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.habits h WHERE h.id = habit_id AND h.user_id = (select auth.uid()))
  );
CREATE POLICY "habit_logs_delete_own" ON public.habit_logs
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- ============================================================================
-- 8. CALENDAR EVENTS
-- ============================================================================

CREATE POLICY "calendar_events_select_own" ON public.calendar_events
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "calendar_events_insert_own" ON public.calendar_events
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND (parent_event_id IS NULL OR EXISTS (SELECT 1 FROM public.calendar_events ce WHERE ce.id = parent_event_id AND ce.user_id = (select auth.uid())))
  );
CREATE POLICY "calendar_events_update_own" ON public.calendar_events
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND (parent_event_id IS NULL OR EXISTS (SELECT 1 FROM public.calendar_events ce WHERE ce.id = parent_event_id AND ce.user_id = (select auth.uid())))
  );
CREATE POLICY "calendar_events_delete_own" ON public.calendar_events
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- ============================================================================
-- 9. AI PERSONAL ASSISTANT TABLES
-- ============================================================================

CREATE POLICY "ai_conversations_select_own" ON public.ai_conversations
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "ai_conversations_insert_own" ON public.ai_conversations
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "ai_conversations_update_own" ON public.ai_conversations
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "ai_conversations_delete_own" ON public.ai_conversations
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "ai_messages_select_own" ON public.ai_messages
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "ai_messages_insert_own" ON public.ai_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.ai_conversations c WHERE c.id = conversation_id AND c.user_id = (select auth.uid()))
  );
CREATE POLICY "ai_messages_update_own" ON public.ai_messages
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.ai_conversations c WHERE c.id = conversation_id AND c.user_id = (select auth.uid()))
  );
CREATE POLICY "ai_messages_delete_own" ON public.ai_messages
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "ai_action_proposals_select_own" ON public.ai_action_proposals
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "ai_action_proposals_insert_own" ON public.ai_action_proposals
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.ai_conversations c WHERE c.id = conversation_id AND c.user_id = (select auth.uid()))
  );
CREATE POLICY "ai_action_proposals_update_own" ON public.ai_action_proposals
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.ai_conversations c WHERE c.id = conversation_id AND c.user_id = (select auth.uid()))
  );
CREATE POLICY "ai_action_proposals_delete_own" ON public.ai_action_proposals
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "ai_daily_insights_select_own" ON public.ai_daily_insights
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "ai_daily_insights_insert_own" ON public.ai_daily_insights
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "ai_daily_insights_update_own" ON public.ai_daily_insights
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "ai_daily_insights_delete_own" ON public.ai_daily_insights
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "ai_usage_logs_select_own" ON public.ai_usage_logs
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "ai_usage_logs_insert_own" ON public.ai_usage_logs
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "ai_usage_logs_update_own" ON public.ai_usage_logs
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "ai_usage_logs_delete_own" ON public.ai_usage_logs
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);
