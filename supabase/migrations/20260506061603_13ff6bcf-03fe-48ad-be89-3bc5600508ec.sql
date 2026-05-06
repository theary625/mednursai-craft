
-- Add missing columns to runs table
ALTER TABLE public.runs
  ADD COLUMN IF NOT EXISTS team_id uuid,
  ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'marketing',
  ADD COLUMN IF NOT EXISTS prompt_string text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS model_used text NOT NULL DEFAULT 'google/gemini-2.5-pro',
  ADD COLUMN IF NOT EXISTS latency_ms integer,
  ADD COLUMN IF NOT EXISTS token_estimate integer,
  ADD COLUMN IF NOT EXISTS rating text DEFAULT NULL;

-- Add a validation trigger for rating values (up/down/null only)
CREATE OR REPLACE FUNCTION public.validate_run_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.rating IS NOT NULL AND NEW.rating NOT IN ('up', 'down') THEN
    RAISE EXCEPTION 'rating must be up, down, or null';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_run_rating
  BEFORE INSERT OR UPDATE ON public.runs
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_run_rating();

-- Index for rate-limit queries
CREATE INDEX IF NOT EXISTS idx_runs_user_created ON public.runs (user_id, created_at DESC);

-- Drop old RLS policies
DROP POLICY IF EXISTS "Users can insert own runs" ON public.runs;
DROP POLICY IF EXISTS "Users can view own runs" ON public.runs;

-- New RLS policies
CREATE POLICY "Team members can view runs"
  ON public.runs FOR SELECT TO authenticated
  USING (
    (team_id IS NOT NULL AND is_team_member(auth.uid(), team_id))
    OR (team_id IS NULL AND user_id = auth.uid())
  );

CREATE POLICY "Users can insert own runs"
  ON public.runs FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own run rating"
  ON public.runs FOR UPDATE TO authenticated
  USING (user_id = auth.uid());
