
-- BriefReady database tables and RLS policies
-- Based on the approved backend guide.

-- =========================================
-- PART 1: CREATE SEVEN TABLES
-- =========================================

CREATE TABLE public.projects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id uuid NOT NULL DEFAULT auth.uid()
        REFERENCES auth.users(id) ON DELETE CASCADE,
    name text NOT NULL DEFAULT 'Untitled project',
    input_path text NOT NULL DEFAULT 'paste'
        CHECK (input_path IN ('paste', 'guided')),
    status text NOT NULL DEFAULT 'draft',
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL
        REFERENCES public.projects(id) ON DELETE CASCADE,
    original_text text NOT NULL
        CHECK (char_length(original_text) BETWEEN 1 AND 5000),
    kind text NOT NULL DEFAULT 'original'
        CHECK (kind IN ('original', 'with_answers')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.findings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL
        REFERENCES public.projects(id) ON DELETE CASCADE,
    request_id uuid NOT NULL
        REFERENCES public.requests(id) ON DELETE CASCADE,
    label text NOT NULL
        CHECK (label IN ('confirmed', 'unclear', 'missing')),
    type text NOT NULL,
    text text NOT NULL,
    decision_state text
        CHECK (decision_state IN
        ('requested', 'current_practice', 'considering', 'undecided')),
    source_quote text,
    start_pos int,
    end_pos int,
    origin text NOT NULL
        CHECK (origin IN ('rule', 'ai', 'user')),
    accepted boolean NOT NULL DEFAULT false,
    user_edit text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.clarifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL
        REFERENCES public.projects(id) ON DELETE CASCADE,
    question text NOT NULL,
    priority int NOT NULL DEFAULT 1,
    answer text,
    status text NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'answered', 'not_sure', 'dropped')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.briefs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id uuid NOT NULL
        REFERENCES public.projects(id) ON DELETE CASCADE,
    version int NOT NULL DEFAULT 1,
    content jsonb NOT NULL,
    status text NOT NULL DEFAULT 'draft',
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (project_id, version)
);

CREATE TABLE public.question_library (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    topic text NOT NULL,
    question text NOT NULL,
    options jsonb NOT NULL,
    multi boolean NOT NULL DEFAULT false,
    sort_order int NOT NULL DEFAULT 0
);

CREATE TABLE public.approvals (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    brief_id uuid NOT NULL
        REFERENCES public.briefs(id) ON DELETE CASCADE,
    decision text NOT NULL
        CHECK (decision IN ('approved', 'changes_requested')),
    comment text,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- =========================================
-- PART 2: ENABLE ROW LEVEL SECURITY
-- =========================================

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clarifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.briefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approvals ENABLE ROW LEVEL SECURITY;

-- =========================================
-- PART 3: PROJECT POLICIES
-- =========================================

CREATE POLICY "projects: owner reads"
ON public.projects FOR SELECT
USING (owner_id = auth.uid());

CREATE POLICY "projects: owner creates"
ON public.projects FOR INSERT
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "projects: owner updates"
ON public.projects FOR UPDATE
USING (owner_id = auth.uid());

CREATE POLICY "projects: owner deletes"
ON public.projects FOR DELETE
USING (owner_id = auth.uid());

-- =========================================
-- PART 4: HELPER FUNCTION
-- =========================================

CREATE OR REPLACE FUNCTION public.owns_project(p uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.projects
        WHERE id = p AND owner_id = auth.uid()
    );
$$;

-- =========================================
-- PART 5: REQUEST POLICIES
-- =========================================

CREATE POLICY "requests: read"
ON public.requests FOR SELECT
USING (public.owns_project(project_id));

CREATE POLICY "requests: insert"
ON public.requests FOR INSERT
WITH CHECK (public.owns_project(project_id));

CREATE POLICY "requests: delete"
ON public.requests FOR DELETE
USING (public.owns_project(project_id));

-- =========================================
-- PART 6: FINDINGS, CLARIFICATIONS, BRIEFS
-- =========================================

CREATE POLICY "findings: all"
ON public.findings FOR ALL
USING (public.owns_project(project_id))
WITH CHECK (public.owns_project(project_id));

CREATE POLICY "clarifications: all"
ON public.clarifications FOR ALL
USING (public.owns_project(project_id))
WITH CHECK (public.owns_project(project_id));

CREATE POLICY "briefs: all"
ON public.briefs FOR ALL
USING (public.owns_project(project_id))
WITH CHECK (public.owns_project(project_id));

-- =========================================
-- PART 7: APPROVALS POLICY
-- =========================================

CREATE POLICY "approvals: all"
ON public.approvals FOR ALL
USING (
    EXISTS (
        SELECT 1
        FROM public.briefs b
        WHERE b.id = brief_id
        AND public.owns_project(b.project_id)
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.briefs b
        WHERE b.id = brief_id
        AND public.owns_project(b.project_id)
    )
);

-- =========================================
-- PART 8: QUESTION LIBRARY POLICY
-- =========================================

CREATE POLICY "library: anyone reads"
ON public.question_library FOR SELECT
USING (true);
