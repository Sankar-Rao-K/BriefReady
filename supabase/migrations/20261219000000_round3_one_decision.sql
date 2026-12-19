-- One client decision per brief version, even if two clicks arrive at the same moment.
-- Run after 20261218000000_round3.sql.
CREATE UNIQUE INDEX IF NOT EXISTS client_responses_one_decision
    ON public.client_responses (brief_id) WHERE kind = 'decision';

CREATE INDEX IF NOT EXISTS client_responses_unread
    ON public.client_responses (brief_id) WHERE processed_at IS NULL;
