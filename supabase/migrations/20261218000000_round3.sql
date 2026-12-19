
-- BriefReady Round 3: portal links, client replies, change request, usage limit.
-- Run once, after the two existing migration files.

-- 1. Longer requests, and imported conversations
ALTER TABLE public.requests DROP CONSTRAINT requests_original_text_check;
ALTER TABLE public.requests ADD CONSTRAINT requests_original_text_check
    CHECK (char_length(original_text) BETWEEN 1 AND 20000);

ALTER TABLE public.requests DROP CONSTRAINT requests_kind_check;
ALTER TABLE public.requests ADD CONSTRAINT requests_kind_check
    CHECK (kind IN ('original', 'with_answers', 'conversation'));

-- 2. Helper: does the signed-in user own this brief?
CREATE OR REPLACE FUNCTION public.owns_brief(b uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.briefs
        WHERE id = b AND public.owns_project(project_id)
    );
$$;

-- 3. Tables
CREATE TABLE public.share_links (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    brief_id uuid NOT NULL REFERENCES public.briefs(id) ON DELETE CASCADE,
    token text NOT NULL UNIQUE CHECK (char_length(token) >= 32),
    created_at timestamptz NOT NULL DEFAULT now(),
    revoked_at timestamptz
);

CREATE TABLE public.client_responses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    link_id uuid NOT NULL REFERENCES public.share_links(id) ON DELETE CASCADE,
    brief_id uuid NOT NULL REFERENCES public.briefs(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('answer', 'not_sure', 'decision')),
    question text,
    answer text CHECK (char_length(answer) <= 2000),
    decision text CHECK (decision IN ('approved', 'changes_requested')),
    comment text CHECK (char_length(comment) <= 2000),
    created_at timestamptz NOT NULL DEFAULT now(),
    processed_at timestamptz
);

CREATE TABLE public.change_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    brief_id uuid NOT NULL REFERENCES public.briefs(id) ON DELETE CASCADE,
    client_message text NOT NULL,
    items jsonb NOT NULL,
    status text NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'sent', 'approved', 'rejected')),
    comment text,
    created_at timestamptz NOT NULL DEFAULT now(),
    decided_at timestamptz
);

-- Used only by the Edge Functions to limit analyses per visitor (fault F7)
CREATE TABLE public.api_usage (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    visitor text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX api_usage_visitor_time ON public.api_usage (visitor, created_at);

-- 4. Row Level Security
ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_usage ENABLE ROW LEVEL SECURITY;

-- 5. Start from no access, then open only what is needed
REVOKE ALL ON public.share_links, public.client_responses,
              public.change_requests, public.api_usage FROM anon, authenticated;
GRANT SELECT ON public.share_links, public.client_responses,
                public.change_requests TO authenticated;
GRANT UPDATE (revoked_at) ON public.share_links TO authenticated;
GRANT UPDATE (processed_at) ON public.client_responses TO authenticated;
GRANT INSERT (brief_id, client_message, items, status),
      UPDATE (client_message, items, status)
      ON public.change_requests TO authenticated;
GRANT ALL ON public.share_links, public.client_responses,
             public.change_requests, public.api_usage TO service_role;

CREATE POLICY "links: owner reads" ON public.share_links
    FOR SELECT USING (public.owns_brief(brief_id));
CREATE POLICY "links: owner revokes" ON public.share_links
    FOR UPDATE USING (public.owns_brief(brief_id))
    WITH CHECK (public.owns_brief(brief_id));

CREATE POLICY "responses: owner reads" ON public.client_responses
    FOR SELECT USING (public.owns_brief(brief_id));
CREATE POLICY "responses: owner marks processed" ON public.client_responses
    FOR UPDATE USING (public.owns_brief(brief_id))
    WITH CHECK (public.owns_brief(brief_id));

CREATE POLICY "changes: owner reads" ON public.change_requests
    FOR SELECT USING (public.owns_brief(brief_id));
CREATE POLICY "changes: owner creates" ON public.change_requests
    FOR INSERT WITH CHECK (public.owns_brief(brief_id) AND status IN ('draft', 'sent'));
CREATE POLICY "changes: owner edits drafts" ON public.change_requests
    FOR UPDATE USING (public.owns_brief(brief_id) AND status = 'draft')
    WITH CHECK (public.owns_brief(brief_id) AND status IN ('draft', 'sent'));
