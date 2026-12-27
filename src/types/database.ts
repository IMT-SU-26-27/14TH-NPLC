export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  pgbouncer: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_auth: {
        Args: { p_usename: string }
        Returns: {
          password: string
          username: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  private: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assert_cp_competition: {
        Args: { p_competition_id: string }
        Returns: undefined
      }
      assert_team_valid: {
        Args: { p_registration_id: string; p_require_min?: boolean }
        Returns: undefined
      }
      can_view_problem: { Args: { p_problem_id: string }; Returns: boolean }
      competition_open: { Args: { p_competition_id: string }; Returns: boolean }
      cp_is_live: { Args: { p_competition_id: string }; Returns: boolean }
      generate_referral_code: { Args: never; Returns: string }
      is_admin: { Args: never; Returns: boolean }
      is_cp_participant: {
        Args: { p_competition_id: string }
        Returns: boolean
      }
      is_team_leader: { Args: { p_registration_id: string }; Returns: boolean }
      is_team_member: { Args: { p_registration_id: string }; Returns: boolean }
      is_trusted: { Args: never; Returns: boolean }
      registration_editable: {
        Args: { p_registration_id: string }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      competitions: {
        Row: {
          bank_account_holder: string | null
          bank_account_number: string | null
          created_at: string
          description: string
          description_en: string | null
          fee: number
          id: string
          is_active: boolean
          max_members: number
          max_teams: number | null
          min_members: number
          name: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          qris_public_id: string | null
          registration_closes_at: string | null
          registration_opens_at: string | null
          single_device: boolean
          slug: string
          sort_order: number
          twibbon_url: string | null
          type: Database["public"]["Enums"]["competition_type"]
          updated_at: string
          wa_group_url: string | null
        }
        Insert: {
          bank_account_holder?: string | null
          bank_account_number?: string | null
          created_at?: string
          description?: string
          description_en?: string | null
          fee?: number
          id?: string
          is_active?: boolean
          max_members?: number
          max_teams?: number | null
          min_members?: number
          name: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          qris_public_id?: string | null
          registration_closes_at?: string | null
          registration_opens_at?: string | null
          single_device?: boolean
          slug: string
          sort_order?: number
          twibbon_url?: string | null
          type: Database["public"]["Enums"]["competition_type"]
          updated_at?: string
          wa_group_url?: string | null
        }
        Update: {
          bank_account_holder?: string | null
          bank_account_number?: string | null
          created_at?: string
          description?: string
          description_en?: string | null
          fee?: number
          id?: string
          is_active?: boolean
          max_members?: number
          max_teams?: number | null
          min_members?: number
          name?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          qris_public_id?: string | null
          registration_closes_at?: string | null
          registration_opens_at?: string | null
          single_device?: boolean
          slug?: string
          sort_order?: number
          twibbon_url?: string | null
          type?: Database["public"]["Enums"]["competition_type"]
          updated_at?: string
          wa_group_url?: string | null
        }
        Relationships: []
      }
      cp_finalists: {
        Row: {
          competition_id: string
          created_at: string
          registration_id: string
        }
        Insert: {
          competition_id: string
          created_at?: string
          registration_id: string
        }
        Update: {
          competition_id?: string
          created_at?: string
          registration_id?: string
        }
        Relationships: []
      }
      cp_focus_events: {
        Row: {
          competition_id: string
          duration_ms: number | null
          id: string
          is_warning: boolean
          kind: Database["public"]["Enums"]["cp_focus_kind"]
          left_at: string
          problem_id: string | null
          registration_id: string
          returned_at: string | null
          returned_by_reload: boolean
          user_id: string | null
        }
        Insert: {
          competition_id: string
          duration_ms?: never
          id?: string
          is_warning?: boolean
          kind: Database["public"]["Enums"]["cp_focus_kind"]
          left_at?: string
          problem_id?: string | null
          registration_id: string
          returned_at?: string | null
          returned_by_reload?: boolean
          user_id?: string | null
        }
        Update: {
          competition_id?: string
          duration_ms?: never
          id?: string
          is_warning?: boolean
          kind?: Database["public"]["Enums"]["cp_focus_kind"]
          left_at?: string
          problem_id?: string | null
          registration_id?: string
          returned_at?: string | null
          returned_by_reload?: boolean
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cp_focus_events_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_focus_events_problem_id_fkey"
            columns: ["problem_id"]
            isOneToOne: false
            referencedRelation: "cp_problems"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_focus_events_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_focus_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cp_judge_claims: {
        Row: {
          claimed_at: string
          kind: string
          registration_id: string
        }
        Insert: {
          claimed_at?: string
          kind: string
          registration_id: string
        }
        Update: {
          claimed_at?: string
          kind?: string
          registration_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cp_judge_claims_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      cp_judge_queue: {
        Row: {
          arrived_at: string
          id: string
          kind: string
          lease_until: string | null
          registration_id: string | null
          seen_at: string
          started_at: string | null
        }
        Insert: {
          arrived_at?: string
          id?: string
          kind: string
          lease_until?: string | null
          registration_id?: string | null
          seen_at?: string
          started_at?: string | null
        }
        Update: {
          arrived_at?: string
          id?: string
          kind?: string
          lease_until?: string | null
          registration_id?: string | null
          seen_at?: string
          started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cp_judge_queue_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      cp_leaderboard_snapshots: {
        Row: {
          competition_id: string
          last_solved_at: string | null
          problems: Json
          registration_id: string
          school: string | null
          solved: number
          team_name: string
          tests_passed: number
          total_memory_kb: number
          total_points: number
          total_runtime_ms: number
        }
        Insert: {
          competition_id: string
          last_solved_at?: string | null
          problems?: Json
          registration_id: string
          school?: string | null
          solved?: number
          team_name: string
          tests_passed?: number
          total_memory_kb?: number
          total_points?: number
          total_runtime_ms?: number
        }
        Update: {
          competition_id?: string
          last_solved_at?: string | null
          problems?: Json
          registration_id?: string
          school?: string | null
          solved?: number
          team_name?: string
          tests_passed?: number
          total_memory_kb?: number
          total_points?: number
          total_runtime_ms?: number
        }
        Relationships: [
          {
            foreignKeyName: "cp_leaderboard_snapshots_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_leaderboard_snapshots_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      cp_problem_scores: {
        Row: {
          achieved_at: string
          points: number
          best_memory_kb: number | null
          best_partial: number
          best_submission_id: string | null
          best_time_ms: number | null
          problem_id: string
          registration_id: string
          solved: boolean
          solved_at: string | null
          wrong_attempts: number
        }
        Insert: {
          achieved_at: string
          points: number
          best_memory_kb?: number | null
          best_partial?: number
          best_submission_id?: string | null
          best_time_ms?: number | null
          problem_id: string
          registration_id: string
          solved?: boolean
          solved_at?: string | null
          wrong_attempts?: number
        }
        Update: {
          achieved_at?: string
          points?: number
          best_memory_kb?: number | null
          best_partial?: number
          best_submission_id?: string | null
          best_time_ms?: number | null
          problem_id?: string
          registration_id?: string
          solved?: boolean
          solved_at?: string | null
          wrong_attempts?: number
        }
        Relationships: [
          {
            foreignKeyName: "cp_problem_scores_best_submission_id_fkey"
            columns: ["best_submission_id"]
            referencedRelation: "cp_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_problem_scores_problem_id_fkey"
            columns: ["problem_id"]
            referencedRelation: "cp_problems"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_problem_scores_registration_id_fkey"
            columns: ["registration_id"]
            referencedRelation: "registration_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_problem_scores_registration_id_fkey"
            columns: ["registration_id"]
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      cp_problems: {
        Row: {
          competition_id: string
          constraints: string
          constraints_en: string
          created_at: string
          difficulty: Database["public"]["Enums"]["cp_difficulty"]
          forbidden_patterns: string[]
          id: string
          input_format: string
          input_format_en: string
          is_published: boolean
          level: number
          max_code_bytes: number | null
          memory_limit_kb: number
          memory_limits_kb: Json | null
          output_format: string
          output_format_en: string
          points: number
          round: Database["public"]["Enums"]["cp_round"]
          statement: string
          statement_en: string
          time_limit_ms: number
          time_limits_ms: Json | null
          title: string
          title_en: string
          updated_at: string
          validator_code: string
          validator_language: Database["public"]["Enums"]["cp_language"] | null
        }
        Insert: {
          competition_id: string
          constraints?: string
          constraints_en?: string
          created_at?: string
          difficulty?: Database["public"]["Enums"]["cp_difficulty"]
          forbidden_patterns?: string[]
          id?: string
          input_format?: string
          input_format_en?: string
          is_published?: boolean
          level: number
          max_code_bytes?: number | null
          memory_limit_kb?: number
          memory_limits_kb?: Json | null
          output_format?: string
          output_format_en?: string
          points: number
          round?: Database["public"]["Enums"]["cp_round"]
          statement: string
          time_limit_ms?: number
          time_limits_ms?: Json | null
          title: string
          title_en?: string
          updated_at?: string
          validator_code?: string
          validator_language?: Database["public"]["Enums"]["cp_language"] | null
        }
        Update: {
          competition_id?: string
          constraints?: string
          constraints_en?: string
          created_at?: string
          difficulty?: Database["public"]["Enums"]["cp_difficulty"]
          forbidden_patterns?: string[]
          id?: string
          input_format?: string
          input_format_en?: string
          is_published?: boolean
          level?: number
          max_code_bytes?: number | null
          memory_limit_kb?: number
          memory_limits_kb?: Json | null
          output_format?: string
          output_format_en?: string
          points?: number
          round?: Database["public"]["Enums"]["cp_round"]
          statement?: string
          statement_en?: string
          time_limit_ms?: number
          time_limits_ms?: Json | null
          title?: string
          title_en?: string
          updated_at?: string
          validator_code?: string
          validator_language?: Database["public"]["Enums"]["cp_language"] | null
        }
        Relationships: [
          {
            foreignKeyName: "cp_problems_competition_id_fkey"
            columns: ["competition_id"]
            referencedRelation: "competition_stats"
            referencedColumns: ["competition_id"]
          },
          {
            foreignKeyName: "cp_problems_competition_id_fkey"
            columns: ["competition_id"]
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
        ]
      }
      cp_round_results: {
        Row: {
          archived_at: string
          competition_id: string
          rank: number
          registration_id: string
          round: Database["public"]["Enums"]["cp_round"]
          solved: number
          team_name: string
          total_memory_kb: number
          total_points: number
          total_runtime_ms: number
        }
        Insert: {
          archived_at?: string
          competition_id: string
          rank: number
          registration_id: string
          round: Database["public"]["Enums"]["cp_round"]
          solved: number
          team_name: string
          total_memory_kb: number
          total_points: number
          total_runtime_ms: number
        }
        Update: {
          archived_at?: string
          competition_id?: string
          rank?: number
          registration_id?: string
          round?: Database["public"]["Enums"]["cp_round"]
          solved?: number
          team_name?: string
          total_memory_kb?: number
          total_points?: number
          total_runtime_ms?: number
        }
        Relationships: []
      }
      cp_scores: {
        Row: {
          competition_id: string
          last_solved_at: string | null
          problems: Json
          registration_id: string
          school: string | null
          solved: number
          team_name: string
          tests_passed: number
          total_memory_kb: number
          total_points: number
          total_runtime_ms: number
          updated_at: string
        }
        Insert: {
          competition_id: string
          last_solved_at?: string | null
          problems?: Json
          registration_id: string
          school?: string | null
          solved?: number
          team_name: string
          tests_passed?: number
          total_memory_kb?: number
          total_points?: number
          total_runtime_ms?: number
          updated_at?: string
        }
        Update: {
          competition_id?: string
          last_solved_at?: string | null
          problems?: Json
          registration_id?: string
          school?: string | null
          solved?: number
          team_name?: string
          tests_passed?: number
          total_memory_kb?: number
          total_points?: number
          total_runtime_ms?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cp_scores_competition_id_fkey"
            columns: ["competition_id"]
            referencedRelation: "competition_stats"
            referencedColumns: ["competition_id"]
          },
          {
            foreignKeyName: "cp_scores_competition_id_fkey"
            columns: ["competition_id"]
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_scores_registration_id_fkey"
            columns: ["registration_id"]
            referencedRelation: "registration_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_scores_registration_id_fkey"
            columns: ["registration_id"]
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      cp_sessions: {
        Row: {
          competition_id: string
          created_at: string
          duration_seconds: number | null
          ended_at: string | null
          finalists_announced_at: string | null
          id: string
          leaderboard_frozen_at: string | null
          leaderboard_frozen_auto: boolean
          leaderboard_released_at: string | null
          paused_at: string | null
          paused_seconds: number
          round: Database["public"]["Enums"]["cp_round"]
          scheduled_end_at: string | null
          scheduled_start_at: string | null
          started_at: string | null
          started_by: string | null
          status: Database["public"]["Enums"]["cp_session_status"]
          penalize_compile_error: boolean
          submission_cooldown_seconds: number
          updated_at: string
          wrong_penalty: number
        }
        Insert: {
          competition_id: string
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          finalists_announced_at?: string | null
          id?: string
          leaderboard_frozen_at?: string | null
          leaderboard_frozen_auto?: boolean
          leaderboard_released_at?: string | null
          paused_at?: string | null
          paused_seconds?: number
          round?: Database["public"]["Enums"]["cp_round"]
          scheduled_end_at?: string | null
          scheduled_start_at?: string | null
          started_at?: string | null
          started_by?: string | null
          status?: Database["public"]["Enums"]["cp_session_status"]
          penalize_compile_error?: boolean
          submission_cooldown_seconds?: number
          updated_at?: string
          wrong_penalty?: number
        }
        Update: {
          competition_id?: string
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          finalists_announced_at?: string | null
          id?: string
          leaderboard_frozen_at?: string | null
          leaderboard_frozen_auto?: boolean
          leaderboard_released_at?: string | null
          paused_at?: string | null
          paused_seconds?: number
          round?: Database["public"]["Enums"]["cp_round"]
          scheduled_end_at?: string | null
          scheduled_start_at?: string | null
          started_at?: string | null
          started_by?: string | null
          status?: Database["public"]["Enums"]["cp_session_status"]
          penalize_compile_error?: boolean
          submission_cooldown_seconds?: number
          updated_at?: string
          wrong_penalty?: number
        }
        Relationships: [
          {
            foreignKeyName: "cp_sessions_competition_id_fkey"
            columns: ["competition_id"]
            referencedRelation: "competition_stats"
            referencedColumns: ["competition_id"]
          },
          {
            foreignKeyName: "cp_sessions_competition_id_fkey"
            columns: ["competition_id"]
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_sessions_started_by_fkey"
            columns: ["started_by"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cp_submission_results: {
        Row: {
          id: number
          memory_kb: number | null
          message: string | null
          submission_id: string
          test_case_id: string
          time_ms: number | null
          verdict: Database["public"]["Enums"]["cp_verdict"]
        }
        Insert: {
          id?: never
          memory_kb?: number | null
          message?: string | null
          submission_id: string
          test_case_id: string
          time_ms?: number | null
          verdict: Database["public"]["Enums"]["cp_verdict"]
        }
        Update: {
          id?: never
          memory_kb?: number | null
          message?: string | null
          submission_id?: string
          test_case_id?: string
          time_ms?: number | null
          verdict?: Database["public"]["Enums"]["cp_verdict"]
        }
        Relationships: [
          {
            foreignKeyName: "cp_submission_results_submission_id_fkey"
            columns: ["submission_id"]
            referencedRelation: "cp_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_submission_results_test_case_id_fkey"
            columns: ["test_case_id"]
            referencedRelation: "cp_test_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      cp_submissions: {
        Row: {
          already_solved: boolean
          compile_output: string | null
          created_at: string
          id: string
          language: Database["public"]["Enums"]["cp_language"]
          max_memory_kb: number | null
          max_time_ms: number | null
          passed: number
          problem_id: string
          registration_id: string
          score: number
          source_code: string
          total: number
          user_id: string | null
          verdict: Database["public"]["Enums"]["cp_verdict"]
        }
        Insert: {
          already_solved?: boolean
          compile_output?: string | null
          created_at?: string
          id?: string
          language: Database["public"]["Enums"]["cp_language"]
          max_memory_kb?: number | null
          max_time_ms?: number | null
          passed: number
          problem_id: string
          registration_id: string
          score?: number
          source_code: string
          total: number
          user_id?: string | null
          verdict: Database["public"]["Enums"]["cp_verdict"]
        }
        Update: {
          already_solved?: boolean
          compile_output?: string | null
          created_at?: string
          id?: string
          language?: Database["public"]["Enums"]["cp_language"]
          max_memory_kb?: number | null
          max_time_ms?: number | null
          passed?: number
          problem_id?: string
          registration_id?: string
          score?: number
          source_code?: string
          total?: number
          user_id?: string | null
          verdict?: Database["public"]["Enums"]["cp_verdict"]
        }
        Relationships: [
          {
            foreignKeyName: "cp_submissions_problem_id_fkey"
            columns: ["problem_id"]
            referencedRelation: "cp_problems"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_submissions_registration_id_fkey"
            columns: ["registration_id"]
            referencedRelation: "registration_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_submissions_registration_id_fkey"
            columns: ["registration_id"]
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cp_submissions_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cp_test_cases: {
        Row: {
          created_at: string
          expected_output: string
          id: string
          input: string
          is_sample: boolean
          ordinal: number
          problem_id: string
        }
        Insert: {
          created_at?: string
          expected_output: string
          id?: string
          input?: string
          is_sample?: boolean
          ordinal: number
          problem_id: string
        }
        Update: {
          created_at?: string
          expected_output?: string
          id?: string
          input?: string
          is_sample?: boolean
          ordinal?: number
          problem_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cp_test_cases_problem_id_fkey"
            columns: ["problem_id"]
            referencedRelation: "cp_problems"
            referencedColumns: ["id"]
          },
        ]
      }
      nw_actions: {
        Row: {
          actor_id: string | null
          created_at: string
          id: number
          key: string | null
          registration_id: string | null
          request: Json
          response: Json | null
          round: number | null
          t_sec: number | null
          type: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: never
          key?: string | null
          registration_id?: string | null
          request?: Json
          response?: Json | null
          round?: number | null
          t_sec?: number | null
          type: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: never
          key?: string | null
          registration_id?: string | null
          request?: Json
          response?: Json | null
          round?: number | null
          t_sec?: number | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "nw_actions_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_actions_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "nw_teams"
            referencedColumns: ["registration_id"]
          },
        ]
      }
      nw_assets: {
        Row: {
          base_price: number
          current_price: number
          id: number
          name: string
          sigma: number
          sort: number
        }
        Insert: {
          base_price: number
          current_price: number
          id?: number
          name: string
          sigma: number
          sort?: number
        }
        Update: {
          base_price?: number
          current_price?: number
          id?: number
          name?: string
          sigma?: number
          sort?: number
        }
        Relationships: []
      }
      nw_booth_rounds: {
        Row: {
          booth: Database["public"]["Enums"]["nw_booth"]
          is_open: boolean
          round: number
        }
        Insert: {
          booth: Database["public"]["Enums"]["nw_booth"]
          is_open: boolean
          round: number
        }
        Update: {
          booth?: Database["public"]["Enums"]["nw_booth"]
          is_open?: boolean
          round?: number
        }
        Relationships: [
          {
            foreignKeyName: "nw_booth_rounds_round_fkey"
            columns: ["round"]
            isOneToOne: false
            referencedRelation: "nw_rounds"
            referencedColumns: ["number"]
          },
        ]
      }
      nw_corrections: {
        Row: {
          created_at: string
          id: number
          outcome: Database["public"]["Enums"]["nw_pos_outcome"]
          reason: string
          requested_by: string | null
          resolved_at: string | null
          resolved_by: string | null
          resolved_note: string
          result_id: number
          status: Database["public"]["Enums"]["nw_correction_status"]
        }
        Insert: {
          created_at?: string
          id?: never
          outcome: Database["public"]["Enums"]["nw_pos_outcome"]
          reason: string
          requested_by?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_note?: string
          result_id: number
          status?: Database["public"]["Enums"]["nw_correction_status"]
        }
        Update: {
          created_at?: string
          id?: never
          outcome?: Database["public"]["Enums"]["nw_pos_outcome"]
          reason?: string
          requested_by?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_note?: string
          result_id?: number
          status?: Database["public"]["Enums"]["nw_correction_status"]
        }
        Relationships: [
          {
            foreignKeyName: "nw_corrections_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_corrections_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_corrections_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: false
            referencedRelation: "nw_pos_results"
            referencedColumns: ["id"]
          },
        ]
      }
      nw_events: {
        Row: {
          announce: boolean
          announcement: string
          created_at: string
          created_by: string | null
          duration_sec: number | null
          id: number
          payload: Json
          result: Json | null
          round: number | null
          source: string
          start_sec: number
          status: Database["public"]["Enums"]["nw_event_status"]
          stopped_at_sec: number | null
          type: Database["public"]["Enums"]["nw_event_type"]
        }
        Insert: {
          announce?: boolean
          announcement?: string
          created_at?: string
          created_by?: string | null
          duration_sec?: number | null
          id?: never
          payload: Json
          result?: Json | null
          round?: number | null
          source: string
          start_sec?: number
          status?: Database["public"]["Enums"]["nw_event_status"]
          stopped_at_sec?: number | null
          type: Database["public"]["Enums"]["nw_event_type"]
        }
        Update: {
          announce?: boolean
          announcement?: string
          created_at?: string
          created_by?: string | null
          duration_sec?: number | null
          id?: never
          payload?: Json
          result?: Json | null
          round?: number | null
          source?: string
          start_sec?: number
          status?: Database["public"]["Enums"]["nw_event_status"]
          stopped_at_sec?: number | null
          type?: Database["public"]["Enums"]["nw_event_type"]
        }
        Relationships: [
          {
            foreignKeyName: "nw_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_events_round_fkey"
            columns: ["round"]
            isOneToOne: false
            referencedRelation: "nw_rounds"
            referencedColumns: ["number"]
          },
        ]
      }
      nw_game: {
        Row: {
          competition_id: string | null
          current_round: number | null
          id: number
          leaderboard_mode: string
          settings: Json
          settled_at: string | null
          updated_at: string
          version: number
        }
        Insert: {
          competition_id?: string | null
          current_round?: number | null
          id?: number
          leaderboard_mode?: string
          settings: Json
          settled_at?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          competition_id?: string | null
          current_round?: number | null
          id?: number
          leaderboard_mode?: string
          settings?: Json
          settled_at?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "nw_game_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competition_stats"
            referencedColumns: ["competition_id"]
          },
          {
            foreignKeyName: "nw_game_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
        ]
      }
      nw_holdings: {
        Row: {
          asset_id: number
          registration_id: string
          units: number
        }
        Insert: {
          asset_id: number
          registration_id: string
          units: number
        }
        Update: {
          asset_id?: number
          registration_id?: string
          units?: number
        }
        Relationships: [
          {
            foreignKeyName: "nw_holdings_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "nw_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_holdings_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "nw_teams"
            referencedColumns: ["registration_id"]
          },
        ]
      }
      nw_inventory: {
        Row: {
          item_id: number
          qty: number
          registration_id: string
        }
        Insert: {
          item_id: number
          qty: number
          registration_id: string
        }
        Update: {
          item_id?: number
          qty?: number
          registration_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nw_inventory_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "nw_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_inventory_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "nw_teams"
            referencedColumns: ["registration_id"]
          },
        ]
      }
      nw_items: {
        Row: {
          amount: number
          drop_weight: number
          id: number
          is_active: boolean
          is_percent: boolean
          kind: Database["public"]["Enums"]["nw_item_kind"]
          name: string
          price: number
          sort: number
        }
        Insert: {
          amount: number
          drop_weight?: number
          id?: number
          is_active?: boolean
          is_percent?: boolean
          kind: Database["public"]["Enums"]["nw_item_kind"]
          name: string
          price: number
          sort?: number
        }
        Update: {
          amount?: number
          drop_weight?: number
          id?: number
          is_active?: boolean
          is_percent?: boolean
          kind?: Database["public"]["Enums"]["nw_item_kind"]
          name?: string
          price?: number
          sort?: number
        }
        Relationships: []
      }
      nw_ledger: {
        Row: {
          action_id: number | null
          actor_id: string | null
          asset_id: number | null
          cash_after: number
          cash_delta: number
          created_at: string
          detail: Json
          id: number
          item_id: number | null
          item_qty_delta: number | null
          kind: Database["public"]["Enums"]["nw_ledger_kind"]
          region_id: number | null
          registration_id: string
          round: number | null
          t_sec: number | null
          units_delta: number | null
        }
        Insert: {
          action_id?: number | null
          actor_id?: string | null
          asset_id?: number | null
          cash_after: number
          cash_delta?: number
          created_at?: string
          detail?: Json
          id?: never
          item_id?: number | null
          item_qty_delta?: number | null
          kind: Database["public"]["Enums"]["nw_ledger_kind"]
          region_id?: number | null
          registration_id: string
          round?: number | null
          t_sec?: number | null
          units_delta?: number | null
        }
        Update: {
          action_id?: number | null
          actor_id?: string | null
          asset_id?: number | null
          cash_after?: number
          cash_delta?: number
          created_at?: string
          detail?: Json
          id?: never
          item_id?: number | null
          item_qty_delta?: number | null
          kind?: Database["public"]["Enums"]["nw_ledger_kind"]
          region_id?: number | null
          registration_id?: string
          round?: number | null
          t_sec?: number | null
          units_delta?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "nw_ledger_action_id_fkey"
            columns: ["action_id"]
            isOneToOne: false
            referencedRelation: "nw_actions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_ledger_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_ledger_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "nw_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_ledger_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "nw_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_ledger_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "nw_regions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_ledger_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "nw_teams"
            referencedColumns: ["registration_id"]
          },
        ]
      }
      nw_live: {
        Row: {
          changed_in: unknown
          id: string
          registration_id: string | null
          version: number
        }
        Insert: {
          changed_in?: unknown
          id: string
          registration_id?: string | null
          version?: number
        }
        Update: {
          changed_in?: unknown
          id?: string
          registration_id?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "nw_live_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "nw_teams"
            referencedColumns: ["registration_id"]
          },
        ]
      }
      nw_news: {
        Row: {
          body: string
          page_ids: string[]
          round: number
          title: string
          updated_at: string
        }
        Insert: {
          body?: string
          page_ids?: string[]
          round: number
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          page_ids?: string[]
          round?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nw_news_round_fkey"
            columns: ["round"]
            isOneToOne: true
            referencedRelation: "nw_rounds"
            referencedColumns: ["number"]
          },
        ]
      }
      nw_news_purchases: {
        Row: {
          created_at: string
          price: number
          registration_id: string
          round: number
        }
        Insert: {
          created_at?: string
          price: number
          registration_id: string
          round: number
        }
        Update: {
          created_at?: string
          price?: number
          registration_id?: string
          round?: number
        }
        Relationships: [
          {
            foreignKeyName: "nw_news_purchases_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "nw_teams"
            referencedColumns: ["registration_id"]
          },
          {
            foreignKeyName: "nw_news_purchases_round_fkey"
            columns: ["round"]
            isOneToOne: false
            referencedRelation: "nw_rounds"
            referencedColumns: ["number"]
          },
        ]
      }
      nw_notifications: {
        Row: {
          created_at: string
          data: Json
          id: number
          kind: string
          registration_id: string
        }
        Insert: {
          created_at?: string
          data?: Json
          id?: never
          kind: string
          registration_id: string
        }
        Update: {
          created_at?: string
          data?: Json
          id?: never
          kind?: string
          registration_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nw_notifications_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "nw_teams"
            referencedColumns: ["registration_id"]
          },
        ]
      }
      nw_pos_results: {
        Row: {
          created_at: string
          drop_item_id: number | null
          drop_status: Database["public"]["Enums"]["nw_drop_status"]
          id: number
          outcome: Database["public"]["Enums"]["nw_pos_outcome"]
          post_id: string
          recorded_by: string | null
          registration_id: string
          reward: number
          round: number
          t_sec: number
        }
        Insert: {
          created_at?: string
          drop_item_id?: number | null
          drop_status?: Database["public"]["Enums"]["nw_drop_status"]
          id?: never
          outcome: Database["public"]["Enums"]["nw_pos_outcome"]
          post_id: string
          recorded_by?: string | null
          registration_id: string
          reward: number
          round: number
          t_sec: number
        }
        Update: {
          created_at?: string
          drop_item_id?: number | null
          drop_status?: Database["public"]["Enums"]["nw_drop_status"]
          id?: never
          outcome?: Database["public"]["Enums"]["nw_pos_outcome"]
          post_id?: string
          recorded_by?: string | null
          registration_id?: string
          reward?: number
          round?: number
          t_sec?: number
        }
        Relationships: [
          {
            foreignKeyName: "nw_pos_results_drop_item_id_fkey"
            columns: ["drop_item_id"]
            isOneToOne: false
            referencedRelation: "nw_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_pos_results_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "rally_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_pos_results_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_pos_results_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "nw_teams"
            referencedColumns: ["registration_id"]
          },
          {
            foreignKeyName: "nw_pos_results_round_fkey"
            columns: ["round"]
            isOneToOne: false
            referencedRelation: "nw_rounds"
            referencedColumns: ["number"]
          },
        ]
      }
      nw_pos_slots: {
        Row: {
          claimed_at: string
          claimed_by: string | null
          post_id: string
          registration_id: string
        }
        Insert: {
          claimed_at?: string
          claimed_by?: string | null
          post_id: string
          registration_id: string
        }
        Update: {
          claimed_at?: string
          claimed_by?: string | null
          post_id?: string
          registration_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nw_pos_slots_claimed_by_fkey"
            columns: ["claimed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_pos_slots_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "rally_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_pos_slots_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "nw_teams"
            referencedColumns: ["registration_id"]
          },
        ]
      }
      nw_price_ticks: {
        Row: {
          asset_id: number
          price: number
          round: number
          t_sec: number
          tick: number
        }
        Insert: {
          asset_id: number
          price: number
          round: number
          t_sec: number
          tick: number
        }
        Update: {
          asset_id?: number
          price?: number
          round?: number
          t_sec?: number
          tick?: number
        }
        Relationships: [
          {
            foreignKeyName: "nw_price_ticks_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "nw_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_price_ticks_round_fkey"
            columns: ["round"]
            isOneToOne: false
            referencedRelation: "nw_rounds"
            referencedColumns: ["number"]
          },
        ]
      }
      nw_regions: {
        Row: {
          area_km2: number
          districts: string
          hp: number
          id: number
          island: string
          name: string
          owned_at: string | null
          owner_id: string | null
          province: string
          shield: number
          size: Database["public"]["Enums"]["nw_region_size"]
          value: number
        }
        Insert: {
          area_km2: number
          districts?: string
          hp?: number
          id: number
          island: string
          name: string
          owned_at?: string | null
          owner_id?: string | null
          province: string
          shield?: number
          size: Database["public"]["Enums"]["nw_region_size"]
          value?: number
        }
        Update: {
          area_km2?: number
          districts?: string
          hp?: number
          id?: number
          island?: string
          name?: string
          owned_at?: string | null
          owner_id?: string | null
          province?: string
          shield?: number
          size?: Database["public"]["Enums"]["nw_region_size"]
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "nw_regions_owner_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "nw_teams"
            referencedColumns: ["registration_id"]
          },
        ]
      }
      nw_rounds: {
        Row: {
          clock_anchor: string | null
          clock_offset_sec: number
          converted_at: string | null
          duration_sec: number
          income_paid: number
          last_tick: number
          number: number
          started_at: string | null
          status: Database["public"]["Enums"]["nw_round_status"]
          time_up_at: string | null
          value_multiplier: number
        }
        Insert: {
          clock_anchor?: string | null
          clock_offset_sec?: number
          converted_at?: string | null
          duration_sec: number
          income_paid?: number
          last_tick?: number
          number: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["nw_round_status"]
          time_up_at?: string | null
          value_multiplier?: number
        }
        Update: {
          clock_anchor?: string | null
          clock_offset_sec?: number
          converted_at?: string | null
          duration_sec?: number
          income_paid?: number
          last_tick?: number
          number?: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["nw_round_status"]
          time_up_at?: string | null
          value_multiplier?: number
        }
        Relationships: []
      }
      nw_teams: {
        Row: {
          cash: number
          code: string
          created_at: string
          hp: number
          registration_id: string
          shield: number
        }
        Insert: {
          cash?: number
          code: string
          created_at?: string
          hp: number
          registration_id: string
          shield?: number
        }
        Update: {
          cash?: number
          code?: string
          created_at?: string
          hp?: number
          registration_id?: string
          shield?: number
        }
        Relationships: [
          {
            foreignKeyName: "nw_teams_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "registration_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_teams_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string
          id: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          locale: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          locale?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          locale?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rally_leaderboard_snapshots: {
        Row: {
          competition_id: string
          last_result_at: string | null
          posts_finished: number
          registration_id: string
          school: string | null
          team_name: string
          total_points: number
        }
        Insert: {
          competition_id: string
          last_result_at?: string | null
          posts_finished?: number
          registration_id: string
          school?: string | null
          team_name: string
          total_points?: number
        }
        Update: {
          competition_id?: string
          last_result_at?: string | null
          posts_finished?: number
          registration_id?: string
          school?: string | null
          team_name?: string
          total_points?: number
        }
        Relationships: [
          {
            foreignKeyName: "rally_leaderboard_snapshots_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rally_leaderboard_snapshots_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      rally_scores: {
        Row: {
          competition_id: string
          last_result_at: string | null
          posts_finished: number
          registration_id: string
          school: string | null
          team_name: string
          total_points: number
          updated_at: string
        }
        Insert: {
          competition_id: string
          last_result_at?: string | null
          posts_finished?: number
          registration_id: string
          school?: string | null
          team_name: string
          total_points?: number
          updated_at?: string
        }
        Update: {
          competition_id?: string
          last_result_at?: string | null
          posts_finished?: number
          registration_id?: string
          school?: string | null
          team_name?: string
          total_points?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rally_scores_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rally_scores_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      rally_sessions: {
        Row: {
          competition_id: string
          leaderboard_frozen_at: string | null
          leaderboard_frozen_auto: boolean
          leaderboard_released_at: string | null
          scheduled_end_at: string | null
          status: Database["public"]["Enums"]["rally_session_status"]
          updated_at: string
        }
        Insert: {
          competition_id: string
          leaderboard_frozen_at?: string | null
          leaderboard_frozen_auto?: boolean
          leaderboard_released_at?: string | null
          scheduled_end_at?: string | null
          status?: Database["public"]["Enums"]["rally_session_status"]
          updated_at?: string
        }
        Update: {
          competition_id?: string
          leaderboard_frozen_at?: string | null
          leaderboard_frozen_auto?: boolean
          leaderboard_released_at?: string | null
          scheduled_end_at?: string | null
          status?: Database["public"]["Enums"]["rally_session_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rally_sessions_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
        ]
      }
      rally_post_assignments: {
        Row: {
          created_at: string
          lo_id: string
          post_id: string
        }
        Insert: {
          created_at?: string
          lo_id: string
          post_id: string
        }
        Update: {
          created_at?: string
          lo_id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rally_post_assignments_lo_id_fkey"
            columns: ["lo_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rally_post_assignments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "rally_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      rally_posts: {
        Row: {
          allow_draw: boolean
          competition_id: string
          created_at: string
          id: string
          is_active: boolean
          kind: Database["public"]["Enums"]["rally_post_kind"]
          location: string | null
          name: string
          nw_drop_chance: number | null
          nw_explanation: string
          nw_lose_reward: number | null
          nw_win_reward: number | null
          points_draw: number
          points_lose: number
          points_win: number
          updated_at: string
        }
        Insert: {
          allow_draw?: boolean
          competition_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["rally_post_kind"]
          location?: string | null
          name: string
          nw_drop_chance?: number | null
          nw_explanation?: string
          nw_lose_reward?: number | null
          nw_win_reward?: number | null
          points_draw?: number
          points_lose?: number
          points_win?: number
          updated_at?: string
        }
        Update: {
          allow_draw?: boolean
          competition_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["rally_post_kind"]
          location?: string | null
          name?: string
          nw_drop_chance?: number | null
          nw_explanation?: string
          nw_lose_reward?: number | null
          nw_win_reward?: number | null
          points_draw?: number
          points_lose?: number
          points_win?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rally_posts_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competition_stats"
            referencedColumns: ["competition_id"]
          },
          {
            foreignKeyName: "rally_posts_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
        ]
      }
      rally_result_log: {
        Row: {
          action: Database["public"]["Enums"]["rally_log_action"]
          actor_id: string
          created_at: string
          id: number
          new_outcome: Database["public"]["Enums"]["rally_outcome"] | null
          new_points: number | null
          old_outcome: Database["public"]["Enums"]["rally_outcome"] | null
          old_points: number | null
          post_id: string
          reason: string | null
          registration_id: string
          result_id: string
        }
        Insert: {
          action: Database["public"]["Enums"]["rally_log_action"]
          actor_id: string
          created_at?: string
          id?: number
          new_outcome?: Database["public"]["Enums"]["rally_outcome"] | null
          new_points?: number | null
          old_outcome?: Database["public"]["Enums"]["rally_outcome"] | null
          old_points?: number | null
          post_id: string
          reason?: string | null
          registration_id: string
          result_id: string
        }
        Update: {
          action?: Database["public"]["Enums"]["rally_log_action"]
          actor_id?: string
          created_at?: string
          id?: number
          new_outcome?: Database["public"]["Enums"]["rally_outcome"] | null
          new_points?: number | null
          old_outcome?: Database["public"]["Enums"]["rally_outcome"] | null
          old_points?: number | null
          post_id?: string
          reason?: string | null
          registration_id?: string
          result_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rally_result_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rally_result_log_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "rally_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rally_result_log_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rally_result_log_result_id_fkey"
            columns: ["result_id"]
            isOneToOne: false
            referencedRelation: "rally_results"
            referencedColumns: ["id"]
          },
        ]
      }
      rally_results: {
        Row: {
          client_request_id: string
          corrected_at: string | null
          corrected_by: string | null
          id: string
          outcome: Database["public"]["Enums"]["rally_outcome"]
          points: number
          post_id: string
          recorded_at: string
          recorded_by: string
          registration_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          client_request_id: string
          corrected_at?: string | null
          corrected_by?: string | null
          id?: string
          outcome: Database["public"]["Enums"]["rally_outcome"]
          points: number
          post_id: string
          recorded_at?: string
          recorded_by: string
          registration_id: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          client_request_id?: string
          corrected_at?: string | null
          corrected_by?: string | null
          id?: string
          outcome?: Database["public"]["Enums"]["rally_outcome"]
          points?: number
          post_id?: string
          recorded_at?: string
          recorded_by?: string
          registration_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rally_results_corrected_by_fkey"
            columns: ["corrected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rally_results_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "rally_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rally_results_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rally_results_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rally_results_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      registration_events: {
        Row: {
          actor_id: string | null
          created_at: string
          id: number
          note: string | null
          registration_id: string
          status: Database["public"]["Enums"]["registration_status"]
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: never
          note?: string | null
          registration_id: string
          status: Database["public"]["Enums"]["registration_status"]
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: never
          note?: string | null
          registration_id?: string
          status?: Database["public"]["Enums"]["registration_status"]
        }
        Relationships: [
          {
            foreignKeyName: "registration_events_actor_id_fkey"
            columns: ["actor_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registration_events_registration_id_fkey"
            columns: ["registration_id"]
            referencedRelation: "registration_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registration_events_registration_id_fkey"
            columns: ["registration_id"]
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      registration_members: {
        Row: {
          competition_id: string
          created_at: string
          email: string
          full_name: string
          id: string
          is_leader: boolean
          nisn: string
          phone: string | null
          registration_id: string
          twibbon_proof_format: string | null
          twibbon_proof_public_id: string | null
          twibbon_post_url: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          competition_id: string
          created_at?: string
          email: string
          full_name: string
          id?: string
          is_leader?: boolean
          nisn: string
          phone?: string | null
          registration_id: string
          twibbon_proof_format?: string | null
          twibbon_proof_public_id?: string | null
          twibbon_post_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          competition_id?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_leader?: boolean
          nisn?: string
          phone?: string | null
          registration_id?: string
          twibbon_proof_format?: string | null
          twibbon_proof_public_id?: string | null
          twibbon_post_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "registration_members_registration_fkey"
            columns: ["registration_id", "competition_id"]
            referencedRelation: "registration_overview"
            referencedColumns: ["id", "competition_id"]
          },
          {
            foreignKeyName: "registration_members_registration_fkey"
            columns: ["registration_id", "competition_id"]
            referencedRelation: "registrations"
            referencedColumns: ["id", "competition_id"]
          },
          {
            foreignKeyName: "registration_members_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      registrations: {
        Row: {
          disqualification_reason: string | null
          disqualified_at: string | null
          disqualified_by: string | null
          competition_id: string
          created_at: string
          id: string
          leader_id: string
          payment_proof_format: string | null
          payment_proof_public_id: string | null
          payer_name: string | null
          payment_submitted_at: string | null
          rally_qr_token: string
          referral_code: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          line_id: string | null
          school: string | null
          status: Database["public"]["Enums"]["registration_status"]
          team_name: string
          updated_at: string
        }
        Insert: {
          disqualification_reason?: string | null
          disqualified_at?: string | null
          disqualified_by?: string | null
          competition_id: string
          created_at?: string
          id?: string
          leader_id?: string
          payment_proof_format?: string | null
          payment_proof_public_id?: string | null
          payer_name?: string | null
          payment_submitted_at?: string | null
          rally_qr_token?: string
          referral_code?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          line_id?: string | null
          school?: string | null
          status?: Database["public"]["Enums"]["registration_status"]
          team_name: string
          updated_at?: string
        }
        Update: {
          disqualification_reason?: string | null
          disqualified_at?: string | null
          disqualified_by?: string | null
          competition_id?: string
          created_at?: string
          id?: string
          leader_id?: string
          payment_proof_format?: string | null
          payment_proof_public_id?: string | null
          payer_name?: string | null
          payment_submitted_at?: string | null
          rally_qr_token?: string
          referral_code?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          line_id?: string | null
          school?: string | null
          status?: Database["public"]["Enums"]["registration_status"]
          team_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "registrations_competition_id_fkey"
            columns: ["competition_id"]
            referencedRelation: "competition_stats"
            referencedColumns: ["competition_id"]
          },
          {
            foreignKeyName: "registrations_competition_id_fkey"
            columns: ["competition_id"]
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registrations_leader_id_fkey"
            columns: ["leader_id"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registrations_reviewed_by_fkey"
            columns: ["reviewed_by"]
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      site_content: {
        Row: {
          about_body_en: string
          about_body_id: string
          about_title_en: string
          about_title_id: string
          id: boolean
          updated_at: string
        }
        Insert: {
          about_body_en?: string
          about_body_id?: string
          about_title_en?: string
          about_title_id?: string
          id?: boolean
          updated_at?: string
        }
        Update: {
          about_body_en?: string
          about_body_id?: string
          about_title_en?: string
          about_title_id?: string
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      timeline_events: {
        Row: {
          competition_type: Database["public"]["Enums"]["competition_type"] | null
          created_at: string
          description_en: string
          description_id: string
          ends_on: string | null
          id: string
          starts_on: string
          title_en: string
          title_id: string
          updated_at: string
        }
        Insert: {
          competition_type?: Database["public"]["Enums"]["competition_type"] | null
          created_at?: string
          description_en?: string
          description_id?: string
          ends_on?: string | null
          id?: string
          starts_on: string
          title_en: string
          title_id: string
          updated_at?: string
        }
        Update: {
          competition_type?: Database["public"]["Enums"]["competition_type"] | null
          created_at?: string
          description_en?: string
          description_id?: string
          ends_on?: string | null
          id?: string
          starts_on?: string
          title_en?: string
          title_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      team_device_events: {
        Row: {
          action: Database["public"]["Enums"]["team_device_action"]
          created_at: string
          id: number
          label: string | null
          registration_id: string
          user_id: string | null
        }
        Insert: {
          action: Database["public"]["Enums"]["team_device_action"]
          created_at?: string
          id?: never
          label?: string | null
          registration_id: string
          user_id?: string | null
        }
        Update: {
          action?: Database["public"]["Enums"]["team_device_action"]
          created_at?: string
          id?: never
          label?: string | null
          registration_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_device_events_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_device_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_devices: {
        Row: {
          answer: Database["public"]["Enums"]["team_device_action"] | null
          answered_at: string | null
          answered_device_id: string | null
          claimed_at: string
          device_id: string
          label: string
          pending_at: string | null
          pending_device_id: string | null
          pending_label: string | null
          pending_user_id: string | null
          registration_id: string
          seen_at: string
          user_id: string | null
        }
        Insert: {
          answer?: Database["public"]["Enums"]["team_device_action"] | null
          answered_at?: string | null
          answered_device_id?: string | null
          claimed_at?: string
          device_id: string
          label?: string
          pending_at?: string | null
          pending_device_id?: string | null
          pending_label?: string | null
          pending_user_id?: string | null
          registration_id: string
          seen_at?: string
          user_id?: string | null
        }
        Update: {
          answer?: Database["public"]["Enums"]["team_device_action"] | null
          answered_at?: string | null
          answered_device_id?: string | null
          claimed_at?: string
          device_id?: string
          label?: string
          pending_at?: string | null
          pending_device_id?: string | null
          pending_label?: string | null
          pending_user_id?: string | null
          registration_id?: string
          seen_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_devices_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_devices_pending_user_id_fkey"
            columns: ["pending_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      competition_stats: {
        Row: {
          accepted_people: number | null
          accepted_teams: number | null
          competition_id: string | null
          name: string | null
          total_teams: number | null
          type: Database["public"]["Enums"]["competition_type"] | null
          under_review_teams: number | null
        }
        Relationships: []
      }
      registration_overview: {
        Row: {
          competition_id: string | null
          competition_name: string | null
          competition_type:
            | Database["public"]["Enums"]["competition_type"]
            | null
          created_at: string | null
          id: string | null
          leader_email: string | null
          leader_name: string | null
          leader_nisn: string | null
          leader_phone: string | null
          line_id: string | null
          member_count: number | null
          payment_proof_public_id: string | null
          payment_submitted_at: string | null
          referral_code: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          school: string | null
          status: Database["public"]["Enums"]["registration_status"] | null
          team_name: string | null
        }
        Relationships: [
          {
            foreignKeyName: "registrations_competition_id_fkey"
            columns: ["competition_id"]
            referencedRelation: "competition_stats"
            referencedColumns: ["competition_id"]
          },
          {
            foreignKeyName: "registrations_competition_id_fkey"
            columns: ["competition_id"]
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_competition_wa_group_url: {
        Args: { p_competition_id: string }
        Returns: string
      }
      admin_cp_focus_summary: {
        Args: {
          p_competition_id: string
          p_kind: Database["public"]["Enums"]["cp_focus_kind"] | null
          p_min_ms: number
        }
        Returns: {
          disqualified: boolean
          events: number
          fullscreen_exit: number
          last_left_at: string
          longest_ms: number | null
          open_events: number
          registration_id: string
          tab_hidden: number
          team_name: string
          total_ms: number
          warnings: number
          window_blur: number
        }[]
      }
      admin_save_problem: {
        Args: { p_problem: Json; p_test_cases: Json }
        Returns: string
      }
      competition_team_counts: {
        Args: never
        Returns: {
          competition_id: string
          team_count: number
        }[]
      }
      cp_claim_judge: {
        Args: { p_kind: string; p_registration_id: string; p_seconds: number }
        Returns: boolean
      }
      cp_take_judge_slot: {
        Args: { p_id: string; p_lease_seconds: number; p_max: number }
        Returns: number
      }
      cp_submissions_being_judged: {
        Args: { p_competition_id: string }
        Returns: number
      }
      cp_access: {
        Args: never
        Returns: {
          competition_id: string
          registration_id: string
          session_status: Database["public"]["Enums"]["cp_session_status"]
          round: Database["public"]["Enums"]["cp_round"]
          is_finalist: boolean
        }[]
      }
      cp_save_finalists: {
        Args: { p_competition_id: string; p_registration_ids: string[] }
        Returns: undefined
      }
      cp_start_final: {
        Args: { p_competition_id: string }
        Returns: undefined
      }
      cp_finish_if_time_up: {
        Args: { p_competition_id: string }
        Returns: boolean
      }
      cp_team_warnings: {
        Args: { p_registration_id: string }
        Returns: number
      }
      create_registration: {
        Args: {
          p_competition_id: string
          p_leader_name: string
          p_leader_nisn: string
          p_leader_phone: string
          p_line_id: string | null
          p_payment_proof_format: string
          p_payment_proof_public_id: string
          p_school: string
          p_team_name: string
          p_twibbon_proof_format?: string
          p_twibbon_proof_public_id?: string
          p_payer_name?: string
          p_twibbon_post_url?: string
        }
        Returns: string
      }
      join_team: {
        Args: {
          p_full_name: string
          p_nisn: string
          p_phone?: string
          p_referral_code: string
          p_twibbon_proof_format?: string
          p_twibbon_proof_public_id?: string
          p_twibbon_post_url?: string
        }
        Returns: string
      }
      cp_problem_names: {
        Args: { p_competition_id: string }
        Returns: {
          id: string
          round: Database["public"]["Enums"]["cp_round"]
          level: number
          title: string
          title_en: string
        }[]
      }
      cp_leaderboard_freeze_check: {
        Args: { p_competition_id: string }
        Returns: string
      }
      nw_adjust_items: {
        Args: {
          p_item_id: number
          p_key: string
          p_qty: number
          p_reason: string
          p_registration_id: string
        }
        Returns: Json
      }
      nw_asset_trade: {
        Args: {
          p_asset_id: number
          p_expected_price: number
          p_key: string
          p_registration_id: string
          p_units: number
        }
        Returns: Json
      }
      nw_attack_region: {
        Args: {
          p_expected_owner_id: string
          p_items: Json
          p_key: string
          p_region_id: number
          p_registration_id: string
        }
        Returns: Json
      }
      nw_attack_team: {
        Args: {
          p_items: Json
          p_key: string
          p_registration_id: string
          p_target_id: string
        }
        Returns: Json
      }
      nw_booth_catalog: {
        Args: { p_booth: Database["public"]["Enums"]["nw_booth"] }
        Returns: Json
      }
      nw_booth_team: {
        Args: {
          p_booth: Database["public"]["Enums"]["nw_booth"]
          p_code: string
        }
        Returns: Json
      }
      nw_cancel_event: { Args: { p_event_id: number }; Returns: Json }
      nw_convert_round: { Args: never; Returns: Json }
      nw_heal: {
        Args: {
          p_item_id: number
          p_key: string
          p_region_id?: number
          p_registration_id: string
        }
        Returns: Json
      }
      nw_item_trade: {
        Args: {
          p_expected_price?: number
          p_expected_sell_pct?: number
          p_item_id: number
          p_key: string
          p_qty: number
          p_registration_id: string
        }
        Returns: Json
      }
      nw_monitor: { Args: never; Returns: Json }
      nw_my_team: { Args: never; Returns: Json }
      nw_news_buy: {
        Args: { p_expected_price?: number; p_key: string; p_registration_id: string }
        Returns: Json
      }
      nw_pause_round: { Args: never; Returns: Json }
      nw_pos_claim: {
        Args: { p_code: string; p_post_id: string }
        Returns: Json
      }
      nw_pos_release: {
        Args: { p_post_id: string; p_registration_id: string }
        Returns: Json
      }
      nw_pos_request_correction: {
        Args: {
          p_outcome: Database["public"]["Enums"]["nw_pos_outcome"]
          p_reason: string
          p_result_id: number
        }
        Returns: Json
      }
      nw_pos_save: {
        Args: { p_key: string; p_outcomes: Json; p_post_id: string }
        Returns: Json
      }
      nw_pos_state: { Args: { p_post_id: string }; Returns: Json }
      nw_region_buy: {
        Args: {
          p_expected_value?: number
          p_key: string
          p_region_id: number
          p_registration_id: string
        }
        Returns: Json
      }
      nw_region_sell: {
        Args: {
          p_expected_sell_pct?: number
          p_expected_value?: number
          p_key: string
          p_region_id: number
          p_registration_id: string
        }
        Returns: Json
      }
      nw_reset_game: { Args: { p_confirm: string }; Returns: Json }
      nw_resolve_correction: {
        Args: { p_apply: boolean; p_correction_id: number; p_note: string }
        Returns: Json
      }
      nw_resume_round: { Args: never; Returns: Json }
      nw_run_event: {
        Args: {
          p_announce: boolean
          p_announcement: string
          p_duration_sec?: number
          p_key: string
          p_payload: Json
          p_type: Database["public"]["Enums"]["nw_event_type"]
        }
        Returns: Json
      }
      nw_save_settings: { Args: { p_settings: Json }; Returns: Json }
      nw_schedule_event: {
        Args: {
          p_announce: boolean
          p_announcement: string
          p_duration_sec?: number
          p_key?: string
          p_payload: Json
          p_round: number
          p_start_sec: number
          p_type: Database["public"]["Enums"]["nw_event_type"]
        }
        Returns: Json
      }
      nw_set_booth: {
        Args: {
          p_booth: Database["public"]["Enums"]["nw_booth"]
          p_open: boolean
          p_round: number
        }
        Returns: Json
      }
      nw_setup_teams: { Args: never; Returns: Json }
      nw_set_leaderboard: { Args: { p_mode: string }; Returns: Json }
      nw_shield: {
        Args: {
          p_items: Json
          p_key: string
          p_region_id?: number
          p_registration_id: string
        }
        Returns: Json
      }
      nw_start_round: { Args: { p_number: number }; Returns: Json }
      nw_status: { Args: never; Returns: Json }
      nw_stop_event: { Args: { p_event_id: number }; Returns: Json }
      nw_update_round: {
        Args: { p_duration_min?: number; p_multiplier?: number; p_number: number }
        Returns: Json
      }
      nw_world: { Args: never; Returns: Json }
      rally_leaderboard_freeze_check: {
        Args: { p_competition_id: string }
        Returns: string
      }
      my_wa_group: {
        Args: never
        Returns: {
          competition_name: string
          wa_group_url: string
        }[]
      }
      rally_admin_correct_result: {
        Args: { p_outcome: Database["public"]["Enums"]["rally_outcome"]; p_reason: string; p_result_id: string }
        Returns: string
      }
      rally_admin_delete_result: {
        Args: { p_reason: string; p_result_id: string }
        Returns: undefined
      }
      rally_lookup_team: {
        Args: { p_code: string; p_post_id: string }
        Returns: {
          outcome: Database["public"]["Enums"]["rally_outcome"] | null
          points: number | null
          recorded_at: string | null
          registration_id: string
          result_id: string | null
          school: string | null
          team_name: string
          undo_until: string | null
        }[]
      }
      rally_recent_results: {
        Args: { p_post_id: string }
        Returns: {
          outcome: Database["public"]["Enums"]["rally_outcome"]
          points: number
          recorded_at: string
          result_id: string
          team_name: string
          undo_until: string | null
        }[]
      }
      rally_record_result: {
        Args: {
          p_client_request_id: string
          p_outcome: Database["public"]["Enums"]["rally_outcome"]
          p_post_id: string
          p_registration_id: string
        }
        Returns: {
          outcome: Database["public"]["Enums"]["rally_outcome"]
          points: number
          recorded_at: string
          result_id: string
          undo_until: string
        }[]
      }
      rally_undo_result: {
        Args: { p_result_id: string }
        Returns: undefined
      }
      preview_team: {
        Args: { p_referral_code: string }
        Returns: {
          competition_name: string
          is_joinable: boolean
          leader_name: string
          max_members: number
          member_count: number
          team_name: string
          twibbon_url: string
        }[]
      }
      team_device_allows: {
        Args: { p_competition_id: string; p_device_id: string }
        Returns: boolean
      }
      team_device_answer: {
        Args: { p_approve: boolean; p_competition_id: string; p_device_id: string }
        Returns: string
      }
      team_device_sync: {
        Args: { p_competition_id: string; p_device_id: string; p_label: string; p_request?: boolean }
        Returns: {
          holder_label: string | null
          holder_name: string | null
          holder_since: string | null
          request_at: string | null
          request_label: string | null
          request_name: string | null
          status: string
        }[]
      }
      admin_team_device_reset: {
        Args: { p_registration_id: string }
        Returns: undefined
      }
    }
    Enums: {
      competition_type: "competitive_programming" | "logic"
      cp_difficulty: "easy" | "medium" | "hard"
      cp_round: "preliminary" | "final"
      cp_focus_kind: "tab_hidden" | "window_blur" | "fullscreen_exit"
      cp_language: "python" | "cpp" | "java"
      cp_session_status: "scheduled" | "live" | "paused" | "ended"
      cp_verdict:
        | "accepted"
        | "wrong_answer"
        | "time_limit_exceeded"
        | "memory_limit_exceeded"
        | "compilation_error"
        | "runtime_error_sigsegv"
        | "runtime_error_sigxfsz"
        | "runtime_error_sigfpe"
        | "runtime_error_sigabrt"
        | "runtime_error_nzec"
        | "runtime_error_other"
        | "internal_error"
        | "exec_format_error"
      nw_booth: "region" | "item" | "investment" | "news" | "attack" | "defense"
      nw_correction_status: "pending" | "applied" | "rejected"
      nw_drop_status: "none" | "received" | "forfeited"
      nw_event_status:
        | "scheduled"
        | "running"
        | "done"
        | "stopped"
        | "cancelled"
      nw_event_type:
        | "investment"
        | "region_value"
        | "system_attack"
        | "cash_adjust"
      nw_item_kind: "attack" | "shield" | "heal"
      nw_ledger_kind:
        | "start_cash"
        | "pos_reward"
        | "item_drop"
        | "item_drop_forfeited"
        | "item_buy"
        | "item_sell"
        | "item_use"
        | "item_adjust"
        | "region_buy"
        | "region_sell"
        | "region_income"
        | "region_captured"
        | "region_lost"
        | "region_attacked"
        | "team_attacked"
        | "ko_loss"
        | "shield_added"
        | "healed"
        | "asset_buy"
        | "asset_sell"
        | "news_buy"
        | "adjustment"
        | "convert_region"
        | "convert_asset"
        | "convert_item"
      nw_pos_outcome: "win" | "lose" | "surrender"
      nw_region_size: "small" | "medium" | "large"
      nw_round_status:
        | "pending"
        | "running"
        | "paused"
        | "time_up"
        | "converted"
      payment_method: "qris" | "bank_transfer"
      rally_log_action: "recorded" | "undone" | "corrected" | "deleted"
      rally_outcome: "win" | "lose" | "draw"
      rally_post_kind: "physical" | "digital"
      rally_session_status: "not_open" | "open" | "closed"
      registration_status:
        | "pending_payment"
        | "under_review"
        | "accepted"
        | "rejected"
      team_device_action:
        | "claimed"
        | "took_over_offline"
        | "requested"
        | "approved"
        | "rejected"
        | "expired"
        | "admin_reset"
      user_role: "participant" | "admin" | "lo"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  storage: {
    Tables: {
      buckets: {
        Row: {
          allowed_mime_types: string[] | null
          avif_autodetection: boolean | null
          created_at: string | null
          file_size_limit: number | null
          id: string
          name: string
          owner: string | null
          owner_id: string | null
          public: boolean | null
          type: Database["storage"]["Enums"]["buckettype"]
          updated_at: string | null
        }
        Insert: {
          allowed_mime_types?: string[] | null
          avif_autodetection?: boolean | null
          created_at?: string | null
          file_size_limit?: number | null
          id: string
          name: string
          owner?: string | null
          owner_id?: string | null
          public?: boolean | null
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string | null
        }
        Update: {
          allowed_mime_types?: string[] | null
          avif_autodetection?: boolean | null
          created_at?: string | null
          file_size_limit?: number | null
          id?: string
          name?: string
          owner?: string | null
          owner_id?: string | null
          public?: boolean | null
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string | null
        }
        Relationships: []
      }
      buckets_analytics: {
        Row: {
          created_at: string
          deleted_at: string | null
          format: string
          id: string
          name: string
          type: Database["storage"]["Enums"]["buckettype"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          format?: string
          id?: string
          name: string
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          format?: string
          id?: string
          name?: string
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string
        }
        Relationships: []
      }
      buckets_vectors: {
        Row: {
          created_at: string
          id: string
          type: Database["storage"]["Enums"]["buckettype"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          id: string
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          type?: Database["storage"]["Enums"]["buckettype"]
          updated_at?: string
        }
        Relationships: []
      }
      iceberg_namespaces: {
        Row: {
          bucket_name: string
          catalog_id: string
          created_at: string
          id: string
          metadata: Json
          name: string
          updated_at: string
        }
        Insert: {
          bucket_name: string
          catalog_id: string
          created_at?: string
          id?: string
          metadata?: Json
          name: string
          updated_at?: string
        }
        Update: {
          bucket_name?: string
          catalog_id?: string
          created_at?: string
          id?: string
          metadata?: Json
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "iceberg_namespaces_catalog_id_fkey"
            columns: ["catalog_id"]
            referencedRelation: "buckets_analytics"
            referencedColumns: ["id"]
          },
        ]
      }
      iceberg_tables: {
        Row: {
          bucket_name: string
          catalog_id: string
          created_at: string
          id: string
          location: string
          name: string
          namespace_id: string
          remote_table_id: string | null
          shard_id: string | null
          shard_key: string | null
          updated_at: string
        }
        Insert: {
          bucket_name: string
          catalog_id: string
          created_at?: string
          id?: string
          location: string
          name: string
          namespace_id: string
          remote_table_id?: string | null
          shard_id?: string | null
          shard_key?: string | null
          updated_at?: string
        }
        Update: {
          bucket_name?: string
          catalog_id?: string
          created_at?: string
          id?: string
          location?: string
          name?: string
          namespace_id?: string
          remote_table_id?: string | null
          shard_id?: string | null
          shard_key?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "iceberg_tables_catalog_id_fkey"
            columns: ["catalog_id"]
            referencedRelation: "buckets_analytics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "iceberg_tables_namespace_id_fkey"
            columns: ["namespace_id"]
            referencedRelation: "iceberg_namespaces"
            referencedColumns: ["id"]
          },
        ]
      }
      migrations: {
        Row: {
          executed_at: string | null
          hash: string
          id: number
          name: string
        }
        Insert: {
          executed_at?: string | null
          hash: string
          id: number
          name: string
        }
        Update: {
          executed_at?: string | null
          hash?: string
          id?: number
          name?: string
        }
        Relationships: []
      }
      objects: {
        Row: {
          bucket_id: string | null
          created_at: string | null
          id: string
          last_accessed_at: string | null
          metadata: Json | null
          name: string | null
          owner: string | null
          owner_id: string | null
          path_tokens: string[] | null
          updated_at: string | null
          user_metadata: Json | null
          version: string | null
        }
        Insert: {
          bucket_id?: string | null
          created_at?: string | null
          id?: string
          last_accessed_at?: string | null
          metadata?: Json | null
          name?: string | null
          owner?: string | null
          owner_id?: string | null
          path_tokens?: string[] | null
          updated_at?: string | null
          user_metadata?: Json | null
          version?: string | null
        }
        Update: {
          bucket_id?: string | null
          created_at?: string | null
          id?: string
          last_accessed_at?: string | null
          metadata?: Json | null
          name?: string | null
          owner?: string | null
          owner_id?: string | null
          path_tokens?: string[] | null
          updated_at?: string | null
          user_metadata?: Json | null
          version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "objects_bucketId_fkey"
            columns: ["bucket_id"]
            referencedRelation: "buckets"
            referencedColumns: ["id"]
          },
        ]
      }
      s3_multipart_uploads: {
        Row: {
          bucket_id: string
          created_at: string
          id: string
          in_progress_size: number
          key: string
          metadata: Json | null
          owner_id: string | null
          upload_signature: string
          user_metadata: Json | null
          version: string
        }
        Insert: {
          bucket_id: string
          created_at?: string
          id: string
          in_progress_size?: number
          key: string
          metadata?: Json | null
          owner_id?: string | null
          upload_signature: string
          user_metadata?: Json | null
          version: string
        }
        Update: {
          bucket_id?: string
          created_at?: string
          id?: string
          in_progress_size?: number
          key?: string
          metadata?: Json | null
          owner_id?: string | null
          upload_signature?: string
          user_metadata?: Json | null
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "s3_multipart_uploads_bucket_id_fkey"
            columns: ["bucket_id"]
            referencedRelation: "buckets"
            referencedColumns: ["id"]
          },
        ]
      }
      s3_multipart_uploads_parts: {
        Row: {
          bucket_id: string
          created_at: string
          etag: string
          id: string
          key: string
          owner_id: string | null
          part_number: number
          size: number
          upload_id: string
          version: string
        }
        Insert: {
          bucket_id: string
          created_at?: string
          etag: string
          id?: string
          key: string
          owner_id?: string | null
          part_number: number
          size?: number
          upload_id: string
          version: string
        }
        Update: {
          bucket_id?: string
          created_at?: string
          etag?: string
          id?: string
          key?: string
          owner_id?: string | null
          part_number?: number
          size?: number
          upload_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "s3_multipart_uploads_parts_bucket_id_fkey"
            columns: ["bucket_id"]
            referencedRelation: "buckets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "s3_multipart_uploads_parts_upload_id_fkey"
            columns: ["upload_id"]
            referencedRelation: "s3_multipart_uploads"
            referencedColumns: ["id"]
          },
        ]
      }
      vector_indexes: {
        Row: {
          bucket_id: string
          created_at: string
          data_type: string
          dimension: number
          distance_metric: string
          id: string
          metadata_configuration: Json | null
          name: string
          updated_at: string
        }
        Insert: {
          bucket_id: string
          created_at?: string
          data_type: string
          dimension: number
          distance_metric: string
          id?: string
          metadata_configuration?: Json | null
          name: string
          updated_at?: string
        }
        Update: {
          bucket_id?: string
          created_at?: string
          data_type?: string
          dimension?: number
          distance_metric?: string
          id?: string
          metadata_configuration?: Json | null
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vector_indexes_bucket_id_fkey"
            columns: ["bucket_id"]
            referencedRelation: "buckets_vectors"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      allow_any_operation: {
        Args: { expected_operations: string[] }
        Returns: boolean
      }
      allow_only_operation: {
        Args: { expected_operation: string }
        Returns: boolean
      }
      can_insert_object: {
        Args: { bucketid: string; metadata: Json; name: string; owner: string }
        Returns: undefined
      }
      extension: { Args: { name: string }; Returns: string }
      filename: { Args: { name: string }; Returns: string }
      foldername: { Args: { name: string }; Returns: string[] }
      get_common_prefix: {
        Args: { p_delimiter: string; p_key: string; p_prefix: string }
        Returns: string
      }
      get_size_by_bucket: {
        Args: never
        Returns: {
          bucket_id: string
          size: number
        }[]
      }
      list_multipart_uploads_with_delimiter: {
        Args: {
          bucket_id: string
          delimiter_param: string
          max_keys?: number
          next_key_token?: string
          next_upload_token?: string
          prefix_param: string
        }
        Returns: {
          created_at: string
          id: string
          key: string
        }[]
      }
      list_objects_with_delimiter: {
        Args: {
          _bucket_id: string
          delimiter_param: string
          max_keys?: number
          next_token?: string
          prefix_param: string
          sort_order?: string
          start_after?: string
        }
        Returns: {
          created_at: string
          id: string
          last_accessed_at: string
          metadata: Json
          name: string
          updated_at: string
        }[]
      }
      operation: { Args: never; Returns: string }
      search: {
        Args: {
          bucketname: string
          levels?: number
          limits?: number
          offsets?: number
          prefix: string
          search?: string
          sortcolumn?: string
          sortorder?: string
        }
        Returns: {
          created_at: string
          id: string
          last_accessed_at: string
          metadata: Json
          name: string
          updated_at: string
        }[]
      }
      search_by_timestamp: {
        Args: {
          p_bucket_id: string
          p_level: number
          p_limit: number
          p_prefix: string
          p_sort_column: string
          p_sort_column_after: string
          p_sort_order: string
          p_start_after: string
        }
        Returns: {
          created_at: string
          id: string
          key: string
          last_accessed_at: string
          metadata: Json
          name: string
          updated_at: string
        }[]
      }
      search_v2: {
        Args: {
          bucket_name: string
          levels?: number
          limits?: number
          prefix: string
          sort_column?: string
          sort_column_after?: string
          sort_order?: string
          start_after?: string
        }
        Returns: {
          created_at: string
          id: string
          key: string
          last_accessed_at: string
          metadata: Json
          name: string
          updated_at: string
        }[]
      }
    }
    Enums: {
      buckettype: "STANDARD" | "ANALYTICS" | "VECTOR"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  pgbouncer: {
    Enums: {},
  },
  private: {
    Enums: {},
  },
  public: {
    Enums: {
      competition_type: ["competitive_programming", "logic"],
      cp_difficulty: ["easy", "medium", "hard"],
      cp_round: ["preliminary", "final"],
      cp_focus_kind: ["tab_hidden", "window_blur", "fullscreen_exit"],
      cp_language: ["python", "cpp", "java"],
      cp_session_status: ["scheduled", "live", "paused", "ended"],
      cp_verdict: [
        "accepted",
        "wrong_answer",
        "time_limit_exceeded",
        "memory_limit_exceeded",
        "compilation_error",
        "runtime_error_sigsegv",
        "runtime_error_sigxfsz",
        "runtime_error_sigfpe",
        "runtime_error_sigabrt",
        "runtime_error_nzec",
        "runtime_error_other",
        "internal_error",
        "exec_format_error",
      ],
      nw_booth: ["region", "item", "investment", "news", "attack", "defense"],
      nw_correction_status: ["pending", "applied", "rejected"],
      nw_drop_status: ["none", "received", "forfeited"],
      nw_event_status: ["scheduled", "running", "done", "stopped", "cancelled"],
      nw_event_type: [
        "investment",
        "region_value",
        "system_attack",
        "cash_adjust",
      ],
      nw_item_kind: ["attack", "shield", "heal"],
      nw_ledger_kind: [
        "start_cash",
        "pos_reward",
        "item_drop",
        "item_drop_forfeited",
        "item_buy",
        "item_sell",
        "item_use",
        "item_adjust",
        "region_buy",
        "region_sell",
        "region_income",
        "region_captured",
        "region_lost",
        "region_attacked",
        "team_attacked",
        "ko_loss",
        "shield_added",
        "healed",
        "asset_buy",
        "asset_sell",
        "news_buy",
        "adjustment",
        "convert_region",
        "convert_asset",
        "convert_item",
      ],
      nw_pos_outcome: ["win", "lose", "surrender"],
      nw_region_size: ["small", "medium", "large"],
      nw_round_status: ["pending", "running", "paused", "time_up", "converted"],
      payment_method: ["qris", "bank_transfer"],
      rally_log_action: ["recorded", "undone", "corrected", "deleted"],
      rally_outcome: ["win", "lose", "draw"],
      rally_post_kind: ["physical", "digital"],
      rally_session_status: ["not_open", "open", "closed"],
      registration_status: [
        "pending_payment",
        "under_review",
        "accepted",
        "rejected",
      ],
      team_device_action: [
        "claimed",
        "took_over_offline",
        "requested",
        "approved",
        "rejected",
        "expired",
        "admin_reset",
      ],
      user_role: ["participant", "admin", "lo"],
    },
  },
  storage: {
    Enums: {
      buckettype: ["STANDARD", "ANALYTICS", "VECTOR"],
    },
  },
} as const

