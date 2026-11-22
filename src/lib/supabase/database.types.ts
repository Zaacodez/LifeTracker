export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type NotificationPrefs = {
  budget_alerts: boolean;
  task_reminders: boolean;
  habit_reminders: boolean;
  daily_ai_brief: boolean;
};

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          avatar_url: string | null;
          timezone: string;
          locale: string;
          currency: string;
          theme: "light" | "dark" | "system";
          week_starts_on: number;
          onboarding_completed: boolean;
          is_demo: boolean;
          notification_prefs: NotificationPrefs;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          avatar_url?: string | null;
          timezone?: string;
          locale?: string;
          currency?: string;
          theme?: "light" | "dark" | "system";
          week_starts_on?: number;
          onboarding_completed?: boolean;
          is_demo?: boolean;
          notification_prefs?: NotificationPrefs;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          avatar_url?: string | null;
          timezone?: string;
          locale?: string;
          currency?: string;
          theme?: "light" | "dark" | "system";
          week_starts_on?: number;
          onboarding_completed?: boolean;
          is_demo?: boolean;
          notification_prefs?: NotificationPrefs;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      dashboard_layouts: {
        Row: {
          id: string;
          user_id: string;
          widget_key:
            | "kpi_summary"
            | "today_tasks"
            | "today_habits"
            | "upcoming_schedule"
            | "finance_pulse"
            | "goal_progress"
            | "ai_daily_brief";
          position: number;
          is_visible: boolean;
          config: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          widget_key:
            | "kpi_summary"
            | "today_tasks"
            | "today_habits"
            | "upcoming_schedule"
            | "finance_pulse"
            | "goal_progress"
            | "ai_daily_brief";
          position?: number;
          is_visible?: boolean;
          config?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          position?: number;
          is_visible?: boolean;
          config?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          category: "budget_alert" | "task_due" | "habit_reminder" | "goal_milestone" | "system";
          title: string;
          body: string;
          action_url: string | null;
          dedupe_key: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          category: "budget_alert" | "task_due" | "habit_reminder" | "goal_milestone" | "system";
          title: string;
          body: string;
          action_url?: string | null;
          dedupe_key?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          read_at?: string | null;
        };
        Relationships: [];
      };
      goals: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          description: string;
          notes: string;
          horizon: "short_term" | "long_term";
          category: "career" | "finance" | "health" | "learning" | "personal" | "other";
          status: "active" | "paused" | "completed" | "archived";
          progress_mode: "manual" | "milestones" | "tasks" | "savings";
          manual_progress: number;
          target_date: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          description?: string;
          notes?: string;
          horizon: "short_term" | "long_term";
          category?: "career" | "finance" | "health" | "learning" | "personal" | "other";
          status?: "active" | "paused" | "completed" | "archived";
          progress_mode?: "manual" | "milestones" | "tasks" | "savings";
          manual_progress?: number;
          target_date?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          description?: string;
          notes?: string;
          horizon?: "short_term" | "long_term";
          category?: "career" | "finance" | "health" | "learning" | "personal" | "other";
          status?: "active" | "paused" | "completed" | "archived";
          progress_mode?: "manual" | "milestones" | "tasks" | "savings";
          manual_progress?: number;
          target_date?: string | null;
          completed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      goal_milestones: {
        Row: {
          id: string;
          user_id: string;
          goal_id: string;
          title: string;
          due_date: string | null;
          is_completed: boolean;
          completed_at: string | null;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          goal_id: string;
          title: string;
          due_date?: string | null;
          is_completed?: boolean;
          completed_at?: string | null;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          due_date?: string | null;
          is_completed?: boolean;
          completed_at?: string | null;
          position?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string;
          color: string;
          status: "active" | "completed" | "archived";
          due_date: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          description?: string;
          color?: string;
          status?: "active" | "completed" | "archived";
          due_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          description?: string;
          color?: string;
          status?: "active" | "completed" | "archived";
          due_date?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          user_id: string;
          project_id: string | null;
          goal_id: string | null;
          title: string;
          description: string;
          status: "todo" | "in_progress" | "blocked" | "done" | "archived";
          priority: "low" | "medium" | "high" | "urgent";
          position: number;
          due_at: string | null;
          scheduled_start_at: string | null;
          scheduled_end_at: string | null;
          estimated_minutes: number | null;
          recurrence_rule: Json | null;
          parent_recurring_task_id: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          project_id?: string | null;
          goal_id?: string | null;
          title: string;
          description?: string;
          status?: "todo" | "in_progress" | "blocked" | "done" | "archived";
          priority?: "low" | "medium" | "high" | "urgent";
          position?: number;
          due_at?: string | null;
          scheduled_start_at?: string | null;
          scheduled_end_at?: string | null;
          estimated_minutes?: number | null;
          recurrence_rule?: Json | null;
          parent_recurring_task_id?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          project_id?: string | null;
          goal_id?: string | null;
          title?: string;
          description?: string;
          status?: "todo" | "in_progress" | "blocked" | "done" | "archived";
          priority?: "low" | "medium" | "high" | "urgent";
          position?: number;
          due_at?: string | null;
          scheduled_start_at?: string | null;
          scheduled_end_at?: string | null;
          estimated_minutes?: number | null;
          recurrence_rule?: Json | null;
          parent_recurring_task_id?: string | null;
          completed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      task_subtasks: {
        Row: {
          id: string;
          user_id: string;
          task_id: string;
          title: string;
          is_completed: boolean;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          task_id: string;
          title: string;
          is_completed?: boolean;
          position?: number;
        };
        Update: {
          title?: string;
          is_completed?: boolean;
          position?: number;
        };
        Relationships: [];
      };
      tags: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          color: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          color?: string;
        };
        Update: {
          name?: string;
          color?: string;
        };
        Relationships: [];
      };
      task_tags: {
        Row: {
          task_id: string;
          tag_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          task_id: string;
          tag_id: string;
          user_id: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      task_dependencies: {
        Row: {
          task_id: string;
          depends_on_task_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          task_id: string;
          depends_on_task_id: string;
          user_id: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      time_entries: {
        Row: {
          id: string;
          user_id: string;
          task_id: string;
          started_at: string;
          ended_at: string | null;
          duration_seconds: number | null;
          notes: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          task_id: string;
          started_at?: string;
          ended_at?: string | null;
          duration_seconds?: number | null;
          notes?: string;
        };
        Update: {
          ended_at?: string | null;
          duration_seconds?: number | null;
          notes?: string;
        };
        Relationships: [];
      };
      finance_accounts: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          account_type: "checking" | "savings" | "cash" | "credit_card" | "investment" | "other";
          initial_balance: string;
          current_balance: string;
          color: string;
          is_archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          account_type: "checking" | "savings" | "cash" | "credit_card" | "investment" | "other";
          initial_balance?: string;
          current_balance?: string;
          color?: string;
          is_archived?: boolean;
        };
        Update: {
          name?: string;
          account_type?: "checking" | "savings" | "cash" | "credit_card" | "investment" | "other";
          color?: string;
          is_archived?: boolean;
        };
        Relationships: [];
      };
      finance_categories: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          type: "income" | "expense";
          icon: string;
          color: string;
          is_default: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          type: "income" | "expense";
          icon?: string;
          color?: string;
          is_default?: boolean;
        };
        Update: {
          name?: string;
          icon?: string;
          color?: string;
        };
        Relationships: [];
      };
      recurring_transactions: {
        Row: {
          id: string;
          user_id: string;
          account_id: string;
          category_id: string | null;
          type: "income" | "expense";
          amount: string;
          merchant_or_title: string;
          frequency: "weekly" | "biweekly" | "monthly" | "quarterly" | "yearly";
          next_run_date: string;
          auto_post: boolean;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          account_id: string;
          category_id?: string | null;
          type: "income" | "expense";
          amount: string;
          merchant_or_title: string;
          frequency: "weekly" | "biweekly" | "monthly" | "quarterly" | "yearly";
          next_run_date: string;
          auto_post?: boolean;
          is_active?: boolean;
        };
        Update: {
          account_id?: string;
          category_id?: string | null;
          amount?: string;
          merchant_or_title?: string;
          frequency?: "weekly" | "biweekly" | "monthly" | "quarterly" | "yearly";
          next_run_date?: string;
          auto_post?: boolean;
          is_active?: boolean;
        };
        Relationships: [];
      };
      savings_goals: {
        Row: {
          id: string;
          user_id: string;
          goal_id: string | null;
          account_id: string | null;
          name: string;
          target_amount: string;
          current_amount: string;
          target_date: string | null;
          status: "active" | "completed" | "archived";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          goal_id?: string | null;
          account_id?: string | null;
          name: string;
          target_amount: string;
          current_amount?: string;
          target_date?: string | null;
          status?: "active" | "completed" | "archived";
        };
        Update: {
          goal_id?: string | null;
          account_id?: string | null;
          name?: string;
          target_amount?: string;
          current_amount?: string;
          target_date?: string | null;
          status?: "active" | "completed" | "archived";
        };
        Relationships: [];
      };
      debts: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          lender: string;
          principal_amount: string;
          remaining_amount: string;
          interest_rate_apr: string;
          minimum_payment: string;
          due_day_of_month: number | null;
          status: "active" | "paid_off";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          lender?: string;
          principal_amount: string;
          remaining_amount: string;
          interest_rate_apr?: string;
          minimum_payment?: string;
          due_day_of_month?: number | null;
          status?: "active" | "paid_off";
        };
        Update: {
          name?: string;
          lender?: string;
          remaining_amount?: string;
          interest_rate_apr?: string;
          minimum_payment?: string;
          due_day_of_month?: number | null;
          status?: "active" | "paid_off";
        };
        Relationships: [];
      };
      transactions: {
        Row: {
          id: string;
          user_id: string;
          account_id: string;
          category_id: string | null;
          recurring_id: string | null;
          savings_goal_id: string | null;
          debt_id: string | null;
          type: "income" | "expense" | "transfer";
          transfer_direction: "in" | "out" | null;
          transfer_pair_id: string | null;
          amount: string;
          occurred_on: string;
          merchant: string;
          notes: string;
          receipt_path: string | null;
          idempotency_key: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          account_id: string;
          category_id?: string | null;
          recurring_id?: string | null;
          savings_goal_id?: string | null;
          debt_id?: string | null;
          type: "income" | "expense" | "transfer";
          transfer_direction?: "in" | "out" | null;
          transfer_pair_id?: string | null;
          amount: string;
          occurred_on: string;
          merchant?: string;
          notes?: string;
          receipt_path?: string | null;
          idempotency_key?: string | null;
        };
        Update: {
          category_id?: string | null;
          merchant?: string;
          notes?: string;
          receipt_path?: string | null;
        };
        Relationships: [];
      };
      budgets: {
        Row: {
          id: string;
          user_id: string;
          category_id: string;
          month_date: string;
          limit_amount: string;
          alert_threshold_pct: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          category_id: string;
          month_date: string;
          limit_amount: string;
          alert_threshold_pct?: number;
        };
        Update: {
          limit_amount?: string;
          alert_threshold_pct?: number;
        };
        Relationships: [];
      };
      routines: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          time_of_day: "morning" | "afternoon" | "evening" | "anytime";
          description: string;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          time_of_day?: "morning" | "afternoon" | "evening" | "anytime";
          description?: string;
          position?: number;
        };
        Update: {
          name?: string;
          time_of_day?: "morning" | "afternoon" | "evening" | "anytime";
          description?: string;
          position?: number;
        };
        Relationships: [];
      };
      habits: {
        Row: {
          id: string;
          user_id: string;
          routine_id: string | null;
          goal_id: string | null;
          name: string;
          category: "health" | "mindfulness" | "learning" | "productivity" | "finance" | "other";
          frequency_type: "daily" | "weekly_target" | "custom_days";
          target_per_period: number;
          scheduled_days: number[];
          grace_days_per_week: number;
          reminder_time: string | null;
          is_archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          routine_id?: string | null;
          goal_id?: string | null;
          name: string;
          category?: "health" | "mindfulness" | "learning" | "productivity" | "finance" | "other";
          frequency_type?: "daily" | "weekly_target" | "custom_days";
          target_per_period?: number;
          scheduled_days?: number[];
          grace_days_per_week?: number;
          reminder_time?: string | null;
          is_archived?: boolean;
        };
        Update: {
          routine_id?: string | null;
          goal_id?: string | null;
          name?: string;
          category?: "health" | "mindfulness" | "learning" | "productivity" | "finance" | "other";
          frequency_type?: "daily" | "weekly_target" | "custom_days";
          target_per_period?: number;
          scheduled_days?: number[];
          grace_days_per_week?: number;
          reminder_time?: string | null;
          is_archived?: boolean;
        };
        Relationships: [];
      };
      habit_logs: {
        Row: {
          id: string;
          user_id: string;
          habit_id: string;
          log_date: string;
          status: "completed" | "partial" | "skipped_grace";
          completed_count: number;
          note: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          habit_id: string;
          log_date: string;
          status?: "completed" | "partial" | "skipped_grace";
          completed_count?: number;
          note?: string;
        };
        Update: {
          status?: "completed" | "partial" | "skipped_grace";
          completed_count?: number;
          note?: string;
        };
        Relationships: [];
      };
      calendar_events: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          description: string;
          location: string;
          category: "work" | "personal" | "health" | "finance" | "reminder" | "other";
          color: string;
          starts_at: string;
          ends_at: string;
          is_all_day: boolean;
          recurrence_rule: Json | null;
          parent_event_id: string | null;
          original_start_at: string | null;
          is_cancelled: boolean;
          reminder_minutes_before: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          description?: string;
          location?: string;
          category?: "work" | "personal" | "health" | "finance" | "reminder" | "other";
          color?: string;
          starts_at: string;
          ends_at: string;
          is_all_day?: boolean;
          recurrence_rule?: Json | null;
          parent_event_id?: string | null;
          original_start_at?: string | null;
          is_cancelled?: boolean;
          reminder_minutes_before?: number | null;
        };
        Update: {
          title?: string;
          description?: string;
          location?: string;
          category?: "work" | "personal" | "health" | "finance" | "reminder" | "other";
          color?: string;
          starts_at?: string;
          ends_at?: string;
          is_all_day?: boolean;
          recurrence_rule?: Json | null;
          is_cancelled?: boolean;
          reminder_minutes_before?: number | null;
        };
        Relationships: [];
      };
      ai_conversations: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title?: string;
        };
        Update: {
          title?: string;
        };
        Relationships: [];
      };
      ai_messages: {
        Row: {
          id: string;
          user_id: string;
          conversation_id: string;
          role: "user" | "assistant" | "system";
          content: string;
          grounded_data: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          conversation_id: string;
          role: "user" | "assistant" | "system";
          content: string;
          grounded_data?: Json | null;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      ai_action_proposals: {
        Row: {
          id: string;
          user_id: string;
          conversation_id: string;
          message_id: string | null;
          action_type: "create_task" | "create_calendar_event" | "create_habit" | "upsert_budget";
          summary: string;
          payload: Json;
          status: "pending" | "confirmed" | "rejected" | "expired";
          expires_at: string;
          resolved_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          conversation_id: string;
          message_id?: string | null;
          action_type: "create_task" | "create_calendar_event" | "create_habit" | "upsert_budget";
          summary: string;
          payload: Json;
          status?: "pending" | "confirmed" | "rejected" | "expired";
          expires_at?: string;
        };
        Update: {
          message_id?: string | null;
          status?: "pending" | "confirmed" | "rejected" | "expired";
          resolved_at?: string | null;
        };
        Relationships: [];
      };
      ai_daily_insights: {
        Row: {
          id: string;
          user_id: string;
          insight_date: string;
          factual_summary: Json;
          narrative: string;
          suggestions: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          insight_date: string;
          factual_summary: Json;
          narrative: string;
          suggestions: Json;
        };
        Update: {
          factual_summary?: Json;
          narrative?: Json;
          suggestions?: Json;
        };
        Relationships: [];
      };
      ai_usage_logs: {
        Row: {
          id: string;
          user_id: string;
          usage_date: string;
          request_count: number;
          input_tokens: number;
          output_tokens: number;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          usage_date?: string;
          request_count?: number;
          input_tokens?: number;
          output_tokens?: number;
        };
        Update: {
          request_count?: number;
          input_tokens?: number;
          output_tokens?: number;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      record_transaction: {
        Args: {
          p_account_id: string;
          p_type: "income" | "expense";
          p_amount: string;
          p_occurred_on: string;
          p_category_id?: string | null;
          p_merchant?: string;
          p_notes?: string;
          p_savings_goal_id?: string | null;
          p_debt_id?: string | null;
          p_recurring_id?: string | null;
          p_idempotency_key?: string | null;
        };
        Returns: Database["public"]["Tables"]["transactions"]["Row"];
      };
      create_account_transfer: {
        Args: {
          p_from_account_id: string;
          p_to_account_id: string;
          p_amount: string;
          p_occurred_on: string;
          p_notes?: string;
          p_idempotency_key?: string | null;
        };
        Returns: {
          out_transaction_id: string;
          in_transaction_id: string;
        }[];
      };
      delete_transaction_atomic: {
        Args: {
          p_transaction_id: string;
        };
        Returns: undefined;
      };
      reconcile_account_balance: {
        Args: {
          p_account_id: string;
        };
        Returns: {
          account_id: string;
          stored_balance: string;
          computed_balance: string;
          is_reconciled: boolean;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
