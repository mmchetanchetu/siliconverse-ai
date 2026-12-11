-- ============================================================================
# SiliconVerse AI — Complete Database Schema for Supabase
# Run this in Supabase SQL Editor after creating your project
# ============================================================================

-- Enable extensions
create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- ============================================================================
-- 1. PROFILES (extends Supabase Auth)
-- ============================================================================
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text,
  email text,
  avatar_url text,
  domain text,
  experience_level text,
  career_goals text[],
  subscription_tier text default 'free', -- free, premium, enterprise
  xp_points int default 0,
  level int default 1,
  streak int default 0,
  last_active timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================================================
-- 2. DOMAINS & TOPICS (knowledge graph)
-- ============================================================================
create table if not exists domains (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  description text,
  color text,
  icon text,
  parent_id uuid references domains(id),
  created_at timestamptz default now()
);

create table if not exists topics (
  id uuid primary key default gen_random_uuid(),
  domain_id uuid references domains(id) on delete cascade,
  name text not null,
  slug text not null,
  description text,
  difficulty text,
  prerequisite_ids uuid[],
  created_at timestamptz default now()
);

-- ============================================================================
-- 3. LEARNING CONTENT (original, AI-generated — never copied)
-- ============================================================================
create table if not exists learning_content (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid references topics(id) on delete cascade,
  title text not null,
  slug text not null,
  content_type text,
  body text,
  explanation_level text,
  key_concepts text[],
  ai_generated boolean default true,
  source_references text[],
  views_count int default 0,
  rating float default 0,
  review_status text default 'pending', -- pending, approved, rejected, needs_revision
  review_notes text,
  published_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================================================
-- 4. KNOWLEDGE GRAPH (concepts + relationships for RAG)
-- ============================================================================
create table if not exists concepts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  domain_id uuid references domains(id),
  embedding vector(1536),
  created_at timestamptz default now()
);

create table if not exists concept_relationships (
  id uuid primary key default gen_random_uuid(),
  source_concept_id uuid references concepts(id),
  target_concept_id uuid references concepts(id),
  relationship_type text,
  weight float default 1.0,
  created_at timestamptz default now()
);

-- ============================================================================
-- 5. ROADMAPS
-- ============================================================================
create table if not exists roadmaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  title text not null,
  domain_id uuid references domains(id),
  experience_level text,
  career_goal text,
  status text default 'active',
  ai_generated boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists roadmap_nodes (
  id uuid primary key default gen_random_uuid(),
  roadmap_id uuid references roadmaps(id) on delete cascade,
  topic_id uuid references topics(id),
  order_index int,
  status text default 'pending',
  completed_at timestamptz,
  created_at timestamptz default now()
);

-- ============================================================================
-- 6. INTERVIEWS
-- ============================================================================
create table if not exists interviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  domain_id uuid references domains(id),
  experience_level text,
  company text,
  interview_type text,
  status text default 'in_progress',
  total_score float,
  technical_accuracy float,
  completeness float,
  confidence float,
  communication float,
  started_at timestamptz default now(),
  completed_at timestamptz
);

create table if not exists interview_questions (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid references interviews(id) on delete cascade,
  question_text text not null,
  question_type text,
  difficulty text,
  options jsonb,
  correct_answer text,
  user_answer text,
  ai_analysis text,
  score float,
  missing_points text[],
  suggestions text[],
  audio_url text,
  audio_duration int,
  transcript text,
  order_index int,
  created_at timestamptz default now()
);

-- ============================================================================
-- 7. QUESTION BANK
-- ============================================================================
create table if not exists question_bank (
  id uuid primary key default gen_random_uuid(),
  domain_id uuid references domains(id),
  topic_id uuid references topics(id),
  question_text text not null,
  question_type text,
  difficulty text,
  experience_level text,
  options jsonb,
  correct_answer text,
  explanation text,
  ai_generated boolean default true,
  company_tag text,
  usage_count int default 0,
  success_rate float,
  created_at timestamptz default now()
);

-- ============================================================================
-- 8. PROGRESS & ANALYTICS
-- ============================================================================
create table if not exists user_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  topic_id uuid references topics(id),
  content_id uuid references learning_content(id),
  status text,
  score float,
  time_spent int,
  last_accessed timestamptz default now(),
  created_at timestamptz default now()
);

create table if not exists skill_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  domain_id uuid references domains(id),
  topic_id uuid references topics(id),
  score float,
  updated_at timestamptz default now()
);

-- ============================================================================
-- 9. COMMUNITY
-- ============================================================================
create table if not exists community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  title text not null,
  body text,
  post_type text,
  domain_id uuid references domains(id),
  reputation_score int default 0,
  comment_count int default 0,
  created_at timestamptz default now()
);

create table if not exists badges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  icon text,
  criteria jsonb
);

create table if not exists user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  badge_id uuid references badges(id),
  earned_at timestamptz default now()
);

-- ============================================================================
-- 10. CERTIFICATIONS
-- ============================================================================
create table if not exists certifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  domain_id uuid references domains(id),
  certification_type text,
  certificate_url text,
  issued_at timestamptz default now(),
  valid_until timestamptz
);

-- ============================================================================
-- 11. RESUME & JOB READINESS
-- ============================================================================
create table if not exists resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  file_url text,
  ats_score float,
  skill_gap_analysis jsonb,
  readiness_score float,
  created_at timestamptz default now()
);

-- ============================================================================
-- 12. LAYOUT PLAYGROUND (VLSI Physical Design)
-- ============================================================================
create table if not exists layout_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  challenge_id text,
  layout_elements jsonb,
  time_spent int,
  score float,
  passed boolean default false,
  feedback text,
  ai_analysis jsonb,
  xp_earned int default 0,
  created_at timestamptz default now()
);

create table if not exists layout_challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  domain text,
  difficulty text,
  xp int,
  requirements jsonb,
  drc_rules jsonb,
  created_at timestamptz default now()
);

-- ============================================================================
-- 13. ADMIN / CONTENT GAPS
-- ============================================================================
create table if not exists search_queries (
  id uuid primary key default gen_random_uuid(),
  query text not null,
  user_id uuid references profiles(id),
  results_count int,
  clicked_result_id uuid,
  created_at timestamptz default now()
);

create table if not exists content_gaps (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  domain_id uuid references domains(id),
  gap_score float,
  ai_suggestion text,
  status text default 'open',
  created_at timestamptz default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
alter table profiles enable row level security;
alter table learning_content enable row level security;
alter table interviews enable row level security;
alter table interview_questions enable row level security;
alter table user_progress enable row level security;
alter table skill_scores enable row level security;
alter table community_posts enable row level security;
alter table user_badges enable row level security;
alter table certifications enable row level security;
alter table resumes enable row level security;
alter table layout_submissions enable row level security;
alter table layout_challenges enable row level security;
alter table search_queries enable row level security;
alter table content_gaps enable row level security;

-- Policies
create policy if not exists "Public read for learning content" on learning_content for select using (true);
create policy if not exists "Users manage own profile" on profiles for all using (auth.uid() = id);
create policy if not exists "Users manage own interviews" on interviews for all using (auth.uid() = user_id);
create policy if not exists "Users manage own progress" on user_progress for all using (auth.uid() = user_id);
create policy if not exists "Users manage own resumes" on resumes for all using (auth.uid() = user_id);
create policy if not exists "Users manage own certifications" on certifications for all using (auth.uid() = user_id);
create policy if not exists "Community posts readable by all" on community_posts for select using (true);
create policy if not exists "Users manage own community posts" on community_posts for all using (auth.uid() = user_id);
create policy if not exists "Users manage own layouts" on layout_submissions for all using (auth.uid() = user_id);

-- ============================================================================
-- INDEXES
-- ============================================================================
create index if not exists idx_learning_content_topic on learning_content(topic_id);
create index if not exists idx_interviews_user on interviews(user_id);
create index if not exists idx_interview_questions_interview on interview_questions(interview_id);
create index if not exists idx_user_progress_user on user_progress(user_id);
create index if not exists idx_skill_scores_user on skill_scores(user_id);
create index if not exists idx_community_posts_domain on community_posts(domain_id);
create index if not exists idx_concepts_embedding on concepts using ivfflat (embedding vector_cosine_ops) with (lists = 100);
create index if not exists idx_layout_submissions_user on layout_submissions(user_id);
create index if not exists idx_search_queries_query on search_queries(query);

-- ============================================================================
-- SEED DATA: DOMAINS
-- ============================================================================
insert into domains (id, name, slug, description, color, icon) values
  ('design-verification', 'Design Verification', 'design-verification', 'SV/UVM, Assertions, Coverage, Formal Verification, Emulation', '#38bdf8', '🔍'),
  ('rtl-design', 'RTL Design', 'rtl-design', 'FSM Design, Clock Domain Crossing, Pipeline Design, Low Power', '#0ea5e9', '⚡'),
  ('physical-design', 'Physical Design', 'physical-design', 'Floorplanning, Placement, CTS, Routing, STA, Signoff', '#4ade80', '📐'),
  ('analog-layout', 'Analog Layout', 'analog-layout', 'Matching Techniques, Common Centroid, Guard Rings, LVS, DRC', '#38bdf8', '🔌'),
  ('analog-design', 'Analog Design', 'analog-design', 'Op-Amps, Bandgap, PLL, ADC/DAC', '#38bdf8', '📊'),
  ('digital-design', 'Digital Design', 'digital-design', 'Combinational Logic, Sequential Logic, Arithmetic', '#0ea5e9', '🔢'),
  ('sta', 'STA', 'sta', 'Timing Setup/Hold, Clock Uncertainty, OCV, ECO', '#0ea5e9', '⏱️'),
  ('dft', 'DFT', 'dft', 'Scan, ATPG, BIST, Boundary Scan', '#4ade80', '🧪'),
  ('fpga', 'FPGA', 'fpga', 'Architecture, Synthesis, Implementation, Timing Closure', '#38bdf8', '🔧'),
  ('embedded', 'Embedded Systems', 'embedded', 'ARM, RTOS, Bare Metal, Driver Development', '#4ade80', '💻'),
  ('architecture', 'Computer Architecture', 'architecture', 'Pipelining, Cache Coherency, Branch Prediction', '#0ea5e9', '🏗️'),
  ('soc', 'SoC Design', 'soc', 'Interconnect, Power Management, Verification Flow', '#38bdf8', '🔗'),
  ('lowpower', 'Low Power Verification', 'lowpower', 'UPF, CPF, Power Aware Verification, Power Intent', '#4ade80', '🔋'),
  ('emulation', 'Emulation & Prototyping', 'emulation', 'Emulators, FPGA Prototyping, Hybrid Verification', '#0ea5e9', '🖥️'),
  ('linux', 'Linux & Scripting for VLSI', 'linux', 'Bash, Tcl, Perl, Make, Build Systems', '#4ade80', '🐧'),
  ('python', 'Python Automation for VLSI', 'python', 'Regression, Data Analysis, Flow Automation', '#38bdf8', '🐍'),
  ('ai-semiconductor', 'AI for Semiconductor Engineering', 'ai-semiconductor', 'ML for EDA, AI-Driven Verification, LLM for Chip Design', '#4ade80', '🤖')
on conflict (slug) do nothing;

-- ============================================================================
-- SEED DATA: BADGES
-- ============================================================================
insert into badges (id, name, description, icon, criteria) values
  ('first-steps', 'First Steps', 'Post your first question', '👋', '{"type": "post_count", "count": 1}'),
  ('helpful', 'Helpful', 'Receive 5 upvotes on an answer', '💡', '{"type": "reputation", "count": 5}'),
  ('interview-pro', 'Interview Pro', 'Share 3 interview experiences', '🎤', '{"type": "interview_shares", "count": 3}'),
  ('domain-expert', 'Domain Expert', '100 reputation in a single domain', '🎯', '{"type": "domain_reputation", "count": 100}'),
  ('streak-master', 'Streak Master', '30-day learning streak', '🔥', '{"type": "streak", "count": 30}'),
  ('vlsi-master', 'VLSI Master', 'Complete all topics in a domain', '🏆', '{"type": "domain_complete", "count": 1}'),
  ('early-bird', 'Early Bird', 'Join in the first 100 users', '🐦', '{"type": "early_user", "count": 100}')
on conflict (name) do nothing;

-- ============================================================================
-- SEED DATA: LAYOUT CHALLENGES
-- ============================================================================
insert into layout_challenges (id, title, description, domain, difficulty, xp, requirements, drc_rules) values
  ('inv-layout', 'Inverter Layout', 'Draw 1 NMOS + 1 PMOS connected properly', 'analog-layout', 'beginner', 50,
   '{"nmos": 1, "pmos": 1, "contact": 2}',
   '["MIN_WIDTH", "MIN_SPACING", "OVERLAP"]'),
  ('cc-pair', 'Common Centroid Pair', 'Create a 2x2 common centroid capacitor matching pair', 'analog-layout', 'intermediate', 100,
   '{"capacitor": 4}',
   '["MIN_WIDTH", "MIN_SPACING", "OVERLAP"]'),
  ('guard-ring', 'Guard Ring Design', 'Add guard rings around sensitive analog block', 'analog-layout', 'intermediate', 75,
   '{"nmos": 2, "contact": 4}',
   '["MIN_WIDTH", "MIN_SPACING", "OVERLAP"]'),
  ('drc-fix', 'DRC Debugging Challenge', 'Fix a layout with intentional DRC violations', 'analog-layout', 'advanced', 150,
   '{"nmos": 2, "pmos": 2}',
   '["MIN_WIDTH", "MIN_SPACING", "OVERLAP"]')
on conflict (id) do nothing;

-- ============================================================================
-- COMPLETE
-- ============================================================================
select 'Database schema initialized successfully!' as status;
