# Exam Master Schema

You are a senior Supabase/PostgreSQL engineer. Build the COMPLETE production database schema for the Persian RTL online exam platform "Exam Master Pro" — already running on TanStack Start + React 19 + @supabase/supabase-js (see src/integrations/supabase/client.ts, client.server.ts, auth-middleware.ts).

REFERENCE REPO (project's own Git source, branch=main, head commit=76da7b2 "Add files via upload"):
  https://github.com/mostafabarati7979-lang/20.5.14054
  If this repo is private Lovable cannot fetch it — that is fine: the schema spec below is fully self-sufficient and you must NOT depend on reading the repo to proceed.

  Local key files this spec is derived from:
    - src/integrations/supabase/types.ts          (THE contract — DB['public']['Tables'/'Functions'])
    - src/integrations/supabase/client.ts         (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY)
    - src/integrations/supabase/client.server.ts  (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    - src/integrations/supabase/auth-middleware.ts(requireSupabaseAuth, RLS context)
    - src/integrations/supabase/auth-attacher.ts  (client-side Bearer token attach for serverFn)
    - sql/20260810_zarinpal_payment_gateway.sql   (payments status list + finalize mechanics)
    - sql/20260810_exam_catalog_search.sql        (list_exams_public + exam_catalog_tree)
    - supabase/config.toml → project_id="qwgbslhbhkloixagfwsd"
    - supabase/migrations/                       (existing 27 forward-only migration files)

Hard rule: the TypeScript Database type in src/integrations/supabase/types.ts IS the contract — every Table, Column, Function, FK, Enum below must match it 1:1. Do not invent or omit anything.

ENV (must exist before any query):
  SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY

Anything labeled "(P)" = my best-guess (not strictly in types.ts). Treat as editable defaults and tell me to confirm.

=========================================================
ENUM
=========================================================
app_role: 'admin' | 'candidate'

=========================================================
SCHEMA (forward-only, NEVER drop user data, IF NOT EXISTS everywhere)
=========================================================

-- 1. RLS helpers (create before any policy)
fn public.is_admin() bolean → SECURITY DEFINER (auth.uid has user_roles.role='admin')
fn public.has_role(_user_id uuid, _role app_role) boolean → SECURITY DEFINER
fn public.has_active_subscription(_user_id uuid) boolean → SECURITY DEFINER (active OR valid trial)

-- 2. Identity
profiles        (id uuid PK→auth.users.id ON DELETE CASCADE,
                 full_name text DEFAULT '', email text, mobile text,
                 avatar_url text, status text CHECK IN ('active','inactive','banned'),  -- (P)
                 has_used_trial bool DEFAULT false, trial_started_at, trial_ends_at timestamptz,
                 created_at, updated_at DEFAULT now())
user_roles      (id uuid PK, user_id→profiles.id, role app_role, created_at,
                 UNIQUE(user_id,role), IDX role)
trial_claims    (email text PK, claimed_at, first_user_id→profiles.id)

-- 3. Catalog
organizations   (id, name, slug UNIQUE, description, logo_url,
                 display_order=0, status='active' CHECK IN ('active','inactive'), created_at, updated_at)
categories      (id, name, slug UNIQUE, description,
                 parent_id→categories.id (self-FK tree), display_order, status='active',
                 IDX parent_id, IDX slug)
subjects        (id, name, slug UNIQUE, description, display_order, status='active', created_at, updated_at)

-- 4. Questions
questions       (id, question_text, default_score numeric DEFAULT 1,
                 difficulty='medium' CHECK IN ('easy','medium','hard'),  -- (P)
                 status='active' CHECK IN ('active','inactive','draft'),  -- (P)
                 category_id→categories, subject_id→subjects,
                 created_by→profiles, created_at, updated_at,
                 IDX status, category_id, subject_id, created_by)
question_options(id, question_id→questions ON DELETE CASCADE,
                 option_text, is_correct bool DEFAULT false, display_order,
                 IDX question_id)

-- 5. Exams
exams           (id, title, slug UNIQUE, description, keywords, meta_title, meta_description,
                 level text,  -- (P)
                 status='draft' CHECK IN ('draft','published','archived'),  -- (P)
                 access_type='public' CHECK IN ('public','private','invitation_only'),  -- (P)
                 duration_minutes=60, max_attempts=1, passing_score=50,
                 is_free=true, price=0,
                 randomize_questions=false, randomize_options=false, show_correct_answers=false,
                 year int, period text, round text,
                 category_id→categories, organization_id→organizations,
                 created_by→profiles, created_at, updated_at,
                 IDX status, organization_id, category_id,
                 IDX (status='published') partial)
exam_subjects   (id, exam_id→exams CASCADE, subject_id→subjects,
                 coefficient=1, question_count=0, time_limit_minutes int,
                 negative_marking=false, display_order,
                 UNIQUE(exam_id,subject_id))
exam_categories (id, exam_id→exams CASCADE, category_id→categories CASCADE,
                 UNIQUE(exam_id,category_id))  -- M2M
exam_questions  (id, exam_id→exams CASCADE, question_id→questions,
                 exam_subject_id→exam_subjects NULL, display_order, score=1)
exam_assignments(id, exam_id→exams CASCADE, candidate_id→profiles CASCADE,
                 assigned_at DEFAULT now(), UNIQUE(exam_id,candidate_id))

-- 6. Attempts
exam_attempts   (id, exam_id→exams, candidate_id→profiles,
                 category_ids uuid[],  -- (P) nullable
                 started_at, expires_at, submitted_at,
                 status='in_progress' CHECK IN ('in_progress','submitted','expired','graded'),  -- (P)
                 correct_count=0, incorrect_count=0, unanswered_count=0,
                 total_score=0, earned_score=0, passed=false,
                 IDX exam_id, candidate_id, status)
attempt_answers (id, attempt_id→exam_attempts CASCADE, question_id→questions,
                 selected_option_id→question_options NULL,
                 is_correct bool, score_awarded=0, answered_at DEFAULT now(),
                 UNIQUE(attempt_id,question_id))

-- 7. Subs + Payments
plans           (id, title, price, duration_months int, is_active=true,
                 display_order, created_at, updated_at)
subscriptions   (id, user_id→profiles CASCADE, plan_id→plans,
                 status CHECK IN ('trial','active','expired','cancelled'),  -- matches finalize_gateway_payment SQL
                 started_at, expires_at, created_by→profiles,
                 created_at, updated_at, IDX user_id, status, expires_at)
admin_subscription_grants (id, user_id→profiles CASCADE, admin_id→profiles,
                 days int, expires_at, reason, created_at)
payment_gateway_settings (id boolean PK=true CHECK, gateway='zarinpal',
                 enabled=false, sandbox=true,
                 merchant_id, callback_path='/payment/callback',
                 description='خرید اشتراک سامانه آزمون آنلاین',
                 currency='IRT' CHECK IN ('IRT','IRR'),
                 updated_at, updated_by,
                 RLS: REVOKE ALL FROM anon,authenticated; GRANT ALL TO service_role)
payments        (id, user_id→profiles, plan_id→plans, subscription_id→subscriptions,
                 amount, currency='IRT', gateway='zarinpal',
                 authority, ref_id, card_pan, transaction_id,
                 status CHECK IN ('pending','processing','paid','verified','failed','cancelled','refunded'),
                 paid_at, verified_at, failure_reason,
                 gateway_meta jsonb DEFAULT '{}',
                 created_at, updated_at,
                 UNIQUE-IDX authority NULL, UNIQUE-IDX ref_id NULL,
                 IDX (status,created_at DESC), plan_id, subscription_id, user_id)

-- 8. AI + App settings (single-row/privileged)
ai_settings     (id bool PK=true CHECK, provider='internal', model='',
                 api_key, cache_enabled=true, updated_at,
                 RLS: REVOKE ALL FROM anon,authenticated; GRANT ALL TO service_role)
ai_explanations (question_id→questions CASCADE PK, explanation text, model,
                 created_at, updated_at)
app_settings    (key text PK, value jsonb DEFAULT '{}', updated_at, updated_by)

-- 9. SMS
sms_settings    (id bool PK=true CHECK, provider='sunfar' (P), enabled=false,
                 test_mode=true, api_key, verify_template_id, welcome_template_id,
                 updated_at, updated_by,
                 RLS: REVOKE ALL FROM anon,authenticated; GRANT ALL TO service_role)
sms_otp_codes   (id, mobile, code_hash, expires_at, attempts=0,
                 consumed_at, request_ip, created_at, updated_at,
                 IDX mobile, expires_at)
sms_delivery_logs(id, mobile_masked, purpose, provider_status int, success bool, created_at)

-- 10. Authz / Audit / Reports
question_reports(id, question_id→questions, reporter_id→profiles,
                 attempt_id→exam_attempts NULL, exam_id→exams NULL,
                 reason text, description, admin_note,
                 status='open' CHECK IN ('open','reviewing','resolved','dismissed'),  -- (P)
                 created_at, updated_at, IDX question_id, status, reporter_id)
audit_logs      (id, actor_id→profiles, actor_name,
                 entity, entity_id, action,
                 details jsonb DEFAULT '{}', created_at,
                 IDX (entity,entity_id), actor_id, created_at)

=========================================================
TRIGGERS
=========================================================
T1) auth.users AFTER INSERT → fn handle_new_user() SECURITY DEFINER:
    INSERT profiles(id, full_name, email) VALUES (new.id, new.raw_user_meta_data->>'full_name', new.email);
    INSERT user_roles(user_id, role) VALUES (new.id, 'candidate');
T2) subscriptions BEFORE UPDATE → touch updated_at.

=========================================================
RPCs (all SECURITY DEFINER, search_path=public — create AFTER tables)
=========================================================
[Admin/role]
  claim_first_admin(), admin_set_role(_user_id,_role),
  is_admin(), has_active_subscription(_user_id)

[Admin reporting / management — admin only]
  admin_subscription_stats(),
  admin_list_subscriptions(p_search text, p_status text),
  admin_set_subscription_status(p_user_id, p_status, p_reason),
  admin_grant_subscription(p_user_id, p_days, p_reason, p_plan_id),
  admin_list_payments(p_search text, p_status text, p_limit int),
  admin_payment_stats()

[Taxonomy CRUD — admin only]
  save_organization(p_id, p_name, p_slug, p_description, p_display_order, p_status),
  save_subject(p_id, p_name, p_slug, p_description, p_display_order, p_status),
  delete_organization(p_id), delete_subject(p_id), delete_category(p_id),
  set_exam_categories(p_exam_id, p_category_ids uuid[]),
  set_exam_subjects(p_exam_id, p_rows jsonb)

[Question bank — admin only]
  save_question(p_id, p_text, p_difficulty, p_status, p_category_id,
                p_score, p_options jsonb // [{text,is_correct,order}]),
  import_questions(p_exam_id, p_exam_title, p_category_ids uuid[], p_rows jsonb)

[Exam CRUD — admin only]
  save_exam_v2(p_id, p_slug, p_title, p_description, p_keywords,
               p_meta_title, p_meta_description, p_access_type, p_category_id,
               p_organization_id, p_level, p_duration_minutes, p_max_attempts,
               p_passing_score, p_randomize_questions, p_randomize_options,
               p_show_correct_answers, p_is_free, p_price, p_status, p_year,
               p_period, p_round) → returns exam id (P "v2" signature),
  delete_exam(p_id),
  add_exam_question(p_exam_id, p_question_id),
  remove_exam_question(p_exam_id, p_question_id),
  assign_candidates(p_exam_id, p_candidate_ids uuid[]),
  unassign_candidate(p_exam_id, p_candidate_id)

[Candidate-facing]
  list_exams_public(p_search, p_category_id, p_organization_id, p_year,
                    p_subject_id, p_exam_type, p_is_free, p_level,
                    p_page, p_page_size) RETURNS jsonb   -- existing SQL ref
  exam_catalog_tree() RETURNS jsonb                     -- existing SQL ref
  get_exam_public(p_slug) RETURNS jsonb,
  get_exam_topics(p_exam_id),
  start_attempt(p_exam_id, p_category_ids uuid[]) RETURNS uuid,  -- server sets expires_at = now()+duration
  get_attempt_state(p_attempt_id) RETURNS jsonb,        -- NEVER return option.is_correct (anti-leak)
  save_answer(p_attempt_id, p_question_id, p_option_id),
  submit_attempt(p_attempt_id) RETURNS jsonb,           -- computes scores, sets status='graded'
  get_attempt_review(p_attempt_id) RETURNS jsonb        -- requires owner OR admin AND submitted
  my_subscription() RETURNS jsonb

[Reports — audit log]
  report_question(p_question_id, p_reason, p_description, p_attempt_id, p_exam_id) RETURNS uuid,
  list_question_reports() -- admin only,
  log_audit(_entity, _entity_id, _action, _details jsonb)

[Payments — ZarinPal idempotent — service-role except create_payment_intent]
  create_payment_intent(p_plan_id, p_gateway) RETURNS jsonb,        -- user calls; inserts payments row status='pending'
  finalize_gateway_payment(p_payment_id, p_ref_id, p_amount, p_card_pan) RETURNS jsonb,
  mark_gateway_payment_failed(p_payment_id, p_status, p_reason)

=========================================================
RLS  (ENABLED on every public table)
=========================================================
profiles           SELECT own OR is_admin | UPDATE own OR is_admin | DELETE is_admin
user_roles         SELECT own OR is_admin | I/U/D is_admin
organizations      SELECT (auth.uid AND status='active') OR is_admin | I/U/D is_admin
categories         SELECT (auth.uid AND status='active') OR is_admin | I/U/D is_admin
subjects           SELECT (auth.uid AND status='active') OR is_admin | I/U/D is_admin
questions          SELECT is_admin (candidates go via RPC) | I/U/D is_admin
question_options   SELECT is_admin | I/U/D is_admin
exams              SELECT (access_type='public' AND status='published')
                        OR (access_type IN ('private','invitation_only')
                            AND EXISTS exam_assignments where candidate=auth.uid())
                        OR is_admin | I/U/D is_admin
exam_subjects, exam_categories, exam_questions
                   SELECT follows parent exam visibility | I/U/D is_admin
exam_assignments   SELECT own candidate OR is_admin | I/U/D is_admin
exam_attempts      SELECT own candidate OR is_admin
                   INSERT/UPDATE own candidate only via RPCs | DELETE is_admin
attempt_answers    Service-role only — deny direct to anon/authenticated
subscriptions      SELECT own OR is_admin | I/U only via RPC | DELETE is_admin
admin_subscription_grants SELECT/I/DELETE is_admin
payments           SELECT own OR is_admin | INSERT via create_payment_intent
                   UPDATE only via finalize/mark_failed RPCs | DELETE is_admin
payment_gateway_settings, ai_settings, sms_settings
                   ALL access = service_role. REVOKE ALL FROM anon,authenticated.
ai_explanations    SELECT only via GET attempt_review RPC | I/U/D service_role
app_settings       SELECT is_admin OR service_role | I/U is_admin
question_reports   SELECT own reporter OR is_admin
                   INSERT own reporter=auth.uid | UPDATE is_admin | DELETE is_admin
audit_logs         SELECT is_admin | INSERT service_role | UPDATE/DELETE deny
trial_claims       SELECT is_admin/service_role | I/U service_role
sms_otp_codes, sms_delivery_logs
                   service_role only — REVOKE ALL FROM anon,authenticated.

=========================================================
SEED (one final migration file: YYYYMMDDhhmmss_seed.sql)
=========================================================
-- Default app settings keys
INSERT INTO public.app_settings(key,value) VALUES
  ('site_name','"Exam Master Pro"'),
  ('default_currency','"IRT"'),
  ('trial_days','7'),
  ('free_exam_quota','3'),
  ('support_phone','"02100000000"'),
  ('support_email','"support@example.com"')
ON CONFLICT (key) DO NOTHING;

-- Single-row defaults (placeholders — admin replaces via UI)
INSERT INTO public.ai_settings(id) VALUES (true) ON CONFLICT DO NOTHING;
INSERT INTO public.payment_gateway_settings(id, gateway, enabled, sandbox, callback_path, currency)
  VALUES (true,'zarinpal',false,true,'/payment/callback','IRT') ON CONFLICT DO NOTHING;
INSERT INTO public.sms_settings(id, provider, enabled, test_mode)
  VALUES (true,'sunfar',false,true) ON CONFLICT DO NOTHING;
-- Note: while test_mode=true the SMS test OTP = literal "1234" (per project README).

-- Demo plans
INSERT INTO public.plans(title, price, duration_months, is_active, display_order) VALUES
  ('پلن ماهانه',99000,1,true,1),
  ('پلن سه ماهه',249000,3,true,2),
  ('پلن سالانه',890000,12,true,3);

-- Root categories (enables p_exam_type='employment' / 'educational' filter)
INSERT INTO public.categories(name, slug, description, display_order, status) VALUES
  ('آزمون‌های استخدامی','employment','آزمون‌های دستگاه‌های اجرایی',1,'active'),
  ('آزمون‌های آموزشی','educational','آزمون‌های دانشگاهی و آموزشی',2,'active');

=========================================================
DELIVERABLES
=========================================================
1) Each migration as a separate file in supabase/migrations/ named YYYYMMDDhhmmss_<name>.sql.
2) Regenerate src/integrations/supabase/types.ts so Database['public']['Tables'] and Database['public']['Functions'] exactly match the spec above; do NOT overwrite unrelated code.
3) Run `supabase db push` in our connected Lovable Cloud environment. On ANY failure → STOP and show the exact error.
4) Verification queries (run after apply, paste output):
     SELECT count(*) FROM public.profiles;                 -- expect 0
     SELECT count(*) FROM public.app_settings;             -- expect 6
     SELECT count(*) FROM public.ai_settings;              -- expect 1
     SELECT count(*) FROM public.payment_gateway_settings; -- expect 1
     SELECT count(*) FROM public.sms_settings;             -- expect 1
     SELECT count(*) FROM public.plans;                    -- expect 3
     SELECT count(*) FROM public.categories;               -- expect 2
5) Pre-flight: produce a 5-line summary BEFORE running any migration listing:
   - migrations to create (file names)
   - tables added
   - RPCs added
   - single-row tables (and who writes them)
   - (P) defaults I should confirm or change

DO NOT touch files outside src/integrations/supabase/ and supabase/migrations/. DO NOT add features I didn't ask for.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://master-test.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/5d1315bb-f34c-4dc0-88d1-539ed0a5e14f).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
