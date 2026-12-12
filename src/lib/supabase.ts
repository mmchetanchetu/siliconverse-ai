import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          avatar_url: string | null;
          domain: string | null;
          experience_level: string | null;
          career_goals: string[];
          subscription_tier: string;
          subscription_expires_at: string | null;
          total_xp: number;
          current_level: number;
          current_streak: number;
          longest_streak: number;
          last_active_date: string | null;
          email_verified: boolean;
          email_verification_token: string | null;
          email_verification_expires: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          avatar_url?: string | null;
          domain?: string | null;
          experience_level?: string | null;
          career_goals?: string[];
          subscription_tier?: string;
          subscription_expires_at?: string | null;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          total_xp?: number;
          current_level?: number;
          current_streak?: number;
          longest_streak?: number;
          last_active_date?: string | null;
          email_verified?: boolean;
          email_verification_token?: string | null;
          email_verification_expires?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          domain?: string | null;
          experience_level?: string | null;
          career_goals?: string[];
          subscription_tier?: string;
          subscription_expires_at?: string | null;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          total_xp?: number;
          current_level?: number;
          current_streak?: number;
          longest_streak?: number;
          last_active_date?: string | null;
          email_verified?: boolean;
          email_verification_token?: string | null;
          email_verification_expires?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      domains: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          color: string | null;
          icon: string | null;
          order_index: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          color?: string | null;
          icon?: string | null;
          order_index?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          color?: string | null;
          icon?: string | null;
          order_index?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      topics: {
        Row: {
          id: string;
          domain_id: string;
          name: string;
          slug: string;
          description: string | null;
          difficulty: string;
          order_index: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          domain_id: string;
          name: string;
          slug: string;
          description?: string | null;
          difficulty?: string;
          order_index?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          domain_id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          difficulty?: string;
          order_index?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      learning_content: {
        Row: {
          id: string;
          topic_id: string;
          title: string;
          slug: string;
          content_type: string;
          body: string;
          explanation_level: string;
          key_concepts: string[];
          ai_generated: boolean;
          source_references: string[];
          views_count: number;
          rating: number;
          review_status: string;
          review_notes: string | null;
          published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          topic_id: string;
          title: string;
          slug: string;
          content_type: string;
          body: string;
          explanation_level: string;
          key_concepts?: string[];
          ai_generated?: boolean;
          source_references?: string[];
          views_count?: number;
          rating?: number;
          review_status?: string;
          review_notes?: string | null;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          topic_id?: string;
          title?: string;
          slug?: string;
          content_type?: string;
          body?: string;
          explanation_level?: string;
          key_concepts?: string[];
          ai_generated?: boolean;
          source_references?: string[];
          views_count?: number;
          rating?: number;
          review_status?: string;
          review_notes?: string | null;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      concepts: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          domain_id: string | null;
          embedding: number[] | null;
          is_core: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          domain_id?: string | null;
          embedding?: number[] | null;
          is_core?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          domain_id?: string | null;
          embedding?: number[] | null;
          is_core?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      concept_relationships: {
        Row: {
          id: string;
          source_concept_id: string;
          target_concept_id: string;
          relationship_type: string;
          weight: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          source_concept_id: string;
          target_concept_id: string;
          relationship_type: string;
          weight?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          source_concept_id?: string;
          target_concept_id?: string;
          relationship_type?: string;
          weight?: number;
          created_at?: string;
        };
      };
      roadmaps: {
        Row: {
          id: string;
          user_id: string;
          domain_id: string | null;
          title: string;
          description: string | null;
          experience_level: string;
          career_goal: string | null;
          status: string;
          ai_generated: boolean;
          total_topics: number;
          completed_topics: number;
          estimated_hours: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          domain_id?: string | null;
          title: string;
          description?: string | null;
          experience_level: string;
          career_goal?: string | null;
          status?: string;
          ai_generated?: boolean;
          total_topics?: number;
          completed_topics?: number;
          estimated_hours?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          domain_id?: string | null;
          title?: string;
          description?: string | null;
          experience_level?: string;
          career_goal?: string | null;
          status?: string;
          ai_generated?: boolean;
          total_topics?: number;
          completed_topics?: number;
          estimated_hours?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      roadmap_nodes: {
        Row: {
          id: string;
          roadmap_id: string;
          topic_id: string;
          order_index: number;
          status: string;
          completed_at: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          roadmap_id: string;
          topic_id: string;
          order_index: number;
          status?: string;
          completed_at?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          roadmap_id?: string;
          topic_id?: string;
          order_index?: number;
          status?: string;
          completed_at?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      interviews: {
        Row: {
          id: string;
          user_id: string;
          domain_id: string | null;
          experience_level: string;
          company: string | null;
          interview_type: string;
          status: string;
          total_score: number | null;
          technical_accuracy: number | null;
          completeness: number | null;
          confidence: number | null;
          communication: number | null;
          started_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          domain_id?: string | null;
          experience_level: string;
          company?: string | null;
          interview_type: string;
          status?: string;
          total_score?: number | null;
          technical_accuracy?: number | null;
          completeness?: number | null;
          confidence?: number | null;
          communication?: number | null;
          started_at?: string;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          domain_id?: string | null;
          experience_level?: string;
          company?: string | null;
          interview_type?: string;
          status?: string;
          total_score?: number | null;
          technical_accuracy?: number | null;
          completeness?: number | null;
          confidence?: number | null;
          communication?: number | null;
          started_at?: string;
          completed_at?: string | null;
        };
      };
      interview_questions: {
        Row: {
          id: string;
          interview_id: string;
          question_text: string;
          question_type: string;
          difficulty: string | null;
          options: string[] | null;
          correct_answer: string | null;
          user_answer: string | null;
          ai_analysis: string | null;
          score: number | null;
          missing_points: string[] | null;
          suggestions: string[] | null;
          audio_url: string | null;
          audio_duration: number | null;
          transcript: string | null;
          order_index: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          interview_id: string;
          question_text: string;
          question_type: string;
          difficulty?: string | null;
          options?: string[] | null;
          correct_answer?: string | null;
          user_answer?: string | null;
          ai_analysis?: string | null;
          score?: number | null;
          missing_points?: string[] | null;
          suggestions?: string[] | null;
          audio_url?: string | null;
          audio_duration?: number | null;
          transcript?: string | null;
          order_index?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          interview_id?: string;
          question_text?: string;
          question_type?: string;
          difficulty?: string | null;
          options?: string[] | null;
          correct_answer?: string | null;
          user_answer?: string | null;
          ai_analysis?: string | null;
          score?: number | null;
          missing_points?: string[] | null;
          suggestions?: string[] | null;
          audio_url?: string | null;
          audio_duration?: number | null;
          transcript?: string | null;
          order_index?: number;
          created_at?: string;
        };
      };
      question_bank: {
        Row: {
          id: string;
          domain_id: string | null;
          topic_id: string | null;
          question_text: string;
          question_type: string;
          difficulty: string;
          experience_level: string;
          options: string[] | null;
          correct_answer: string | null;
          explanation: string | null;
          ai_generated: boolean;
          company_tag: string | null;
          usage_count: number;
          success_rate: number | null;
          is_approved: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          domain_id?: string | null;
          topic_id?: string | null;
          question_text: string;
          question_type: string;
          difficulty?: string;
          experience_level?: string;
          options?: string[] | null;
          correct_answer?: string | null;
          explanation?: string | null;
          ai_generated?: boolean;
          company_tag?: string | null;
          usage_count?: number;
          success_rate?: number | null;
          is_approved?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          domain_id?: string | null;
          topic_id?: string | null;
          question_text?: string;
          question_type?: string;
          difficulty?: string;
          experience_level?: string;
          options?: string[] | null;
          correct_answer?: string | null;
          explanation?: string | null;
          ai_generated?: boolean;
          company_tag?: string | null;
          usage_count?: number;
          success_rate?: number | null;
          is_approved?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      user_progress: {
        Row: {
          id: string;
          user_id: string;
          topic_id: string | null;
          content_id: string | null;
          status: string;
          score: number | null;
          time_spent: number | null;
          last_accessed: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          topic_id?: string | null;
          content_id?: string | null;
          status?: string;
          score?: number | null;
          time_spent?: number | null;
          last_accessed?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          topic_id?: string | null;
          content_id?: string | null;
          status?: string;
          score?: number | null;
          time_spent?: number | null;
          last_accessed?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      skill_scores: {
        Row: {
          id: string;
          user_id: string;
          domain_id: string | null;
          domain: Domain['Row'] | null;
          topic_id: string | null;
          topic: Topic['Row'] | null;
          score: number;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          domain_id?: string | null;
          topic_id?: string | null;
          score?: number;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          domain_id?: string | null;
          topic_id?: string | null;
          score?: number;
          updated_at?: string;
        };
      };
      community_posts: {
        Row: {
          id: string;
          user_id: string;
          user: Profile['Row'];
          title: string;
          body: string | null;
          post_type: string;
          domain_id: string | null;
          domain: Domain['Row'] | null;
          reputation_score: number;
          comment_count: number;
          is_pinned: boolean;
          is_locked: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          body?: string | null;
          post_type: string;
          domain_id?: string | null;
          reputation_score?: number;
          comment_count?: number;
          is_pinned?: boolean;
          is_locked?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          body?: string | null;
          post_type?: string;
          domain_id?: string | null;
          reputation_score?: number;
          comment_count?: number;
          is_pinned?: boolean;
          is_locked?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      community_comments: {
        Row: {
          id: string;
          post_id: string;
          post: CommunityPost['Row'];
          user_id: string;
          user: Profile['Row'];
          parent_id: string | null;
          parent: CommunityComment['Row'] | null;
          replies: CommunityComment['Row'][];
          body: string;
          reputation_score: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          post_id: string;
          user_id: string;
          parent_id?: string | null;
          body: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          post_id?: string;
          user_id?: string;
          parent_id?: string | null;
          body?: string;
          reputation_score?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      community_votes: {
        Row: {
          id: string;
          user_id: string;
          user: Profile['Row'];
          post_id: string | null;
          post: CommunityPost['Row'] | null;
          comment_id: string | null;
          comment: CommunityComment['Row'] | null;
          vote_type: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          post_id?: string | null;
          comment_id?: string | null;
          vote_type: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          post_id?: string | null;
          comment_id?: string | null;
          vote_type?: string;
          created_at?: string;
        };
      };
      badges: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          icon: string | null;
          criteria: Json;
          category: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          icon?: string | null;
          criteria?: Json;
          category?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          icon?: string | null;
          criteria?: Json;
          category?: string | null;
          created_at?: string;
        };
      };
      user_badges: {
        Row: {
          id: string;
          user_id: string;
          user: Profile['Row'];
          badge_id: string;
          badge: Badge['Row'];
          earned_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          badge_id: string;
          earned_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          badge_id?: string;
          earned_at?: string;
        };
      };
      certifications: {
        Row: {
          id: string;
          user_id: string;
          user: Profile['Row'];
          domain_id: string | null;
          domain: Domain['Row'] | null;
          certification_type: string;
          certificate_url: string | null;
          certificate_hash: string | null;
          issued_at: string;
          valid_until: string | null;
          is_revoked: boolean;
        };
        Insert: {
          id?: string;
          user_id: string;
          domain_id?: string | null;
          certification_type: string;
          certificate_url?: string | null;
          certificate_hash?: string | null;
          issued_at?: string;
          valid_until?: string | null;
          is_revoked?: boolean;
        };
        Update: {
          id?: string;
          user_id?: string;
          domain_id?: string | null;
          certification_type?: string;
          certificate_url?: string | null;
          certificate_hash?: string | null;
          issued_at?: string;
          valid_until?: string | null;
          is_revoked?: boolean;
        };
      };
      resumes: {
        Row: {
          id: string;
          user_id: string;
          user: Profile['Row'];
          file_url: string | null;
          file_name: string | null;
          file_size: number | null;
          file_type: string | null;
          ats_score: number | null;
          skill_gap_analysis: Json;
          readiness_score: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          file_url?: string | null;
          file_name?: string | null;
          file_size?: number | null;
          file_type?: string | null;
          ats_score?: number | null;
          skill_gap_analysis?: Json;
          readiness_score?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          file_url?: string | null;
          file_name?: string | null;
          file_size?: number | null;
          file_type?: string | null;
          ats_score?: number | null;
          skill_gap_analysis?: Json;
          readiness_score?: number | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      resume_analyses: {
        Row: {
          id: string;
          resume_id: string;
          resume: Resume['Row'];
          analysis_type: string;
          score: number | null;
          details: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          resume_id: string;
          analysis_type: string;
          score?: number | null;
          details?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          resume_id?: string;
          analysis_type?: string;
          score?: number | null;
          details?: Json;
          created_at?: string;
        };
      };
      layout_submissions: {
        Row: {
          id: string;
          user_id: string;
          user: Profile['Row'];
          challenge_id: string | null;
          challenge: LayoutChallenge['Row'] | null;
          layout_elements: Json;
          time_spent: number | null;
          score: number | null;
          passed: boolean;
          feedback: string | null;
          ai_analysis: Json;
          xp_earned: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          challenge_id?: string | null;
          layout_elements: Json;
          time_spent?: number | null;
          score?: number | null;
          passed?: boolean;
          feedback?: string | null;
          ai_analysis?: Json;
          xp_earned?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          challenge_id?: string | null;
          layout_elements?: Json;
          time_spent?: number | null;
          score?: number | null;
          passed?: boolean;
          feedback?: string | null;
          ai_analysis?: Json;
          xp_earned?: number;
          created_at?: string;
        };
      };
      layout_challenges: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          domain: string;
          difficulty: string;
          xp: number;
          requirements: Json;
          drc_rules: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description?: string | null;
          domain: string;
          difficulty: string;
          xp: number;
          requirements?: Json;
          drc_rules?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          description?: string | null;
          domain?: string;
          difficulty?: string;
          xp?: number;
          requirements?: Json;
          drc_rules?: Json;
          created_at?: string;
        };
      };
      search_queries: {
        Row: {
          id: string;
          query: string;
          user_id: string | null;
          user: Profile['Row'] | null;
          results_count: number | null;
          clicked_result_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          query: string;
          user_id?: string | null;
          results_count?: number | null;
          clicked_result_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          query?: string;
          user_id?: string | null;
          results_count?: number | null;
          clicked_result_id?: string | null;
          created_at?: string;
        };
      };
      content_gaps: {
        Row: {
          id: string;
          topic: string;
          domain_id: string | null;
          domain: Domain['Row'] | null;
          gap_score: number;
          ai_suggestion: string | null;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          topic: string;
          domain_id?: string | null;
          gap_score?: number;
          ai_suggestion?: string | null;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          topic?: string;
          domain_id?: string | null;
          gap_score?: number;
          ai_suggestion?: string | null;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          user: Profile['Row'];
          title: string;
          body: string | null;
          type: string;
          is_read: boolean;
          link: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          body?: string | null;
          type?: string;
          is_read?: boolean;
          link?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          body?: string | null;
          type?: string;
          is_read?: boolean;
          link?: string | null;
          created_at?: string;
        };
      };
      bookmarks: {
        Row: {
          id: string;
          user_id: string;
          user: Profile['Row'];
          content_id: string | null;
          post_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          content_id?: string | null;
          post_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          content_id?: string | null;
          post_id?: string | null;
          created_at?: string;
        };
      };
    };
  };
};