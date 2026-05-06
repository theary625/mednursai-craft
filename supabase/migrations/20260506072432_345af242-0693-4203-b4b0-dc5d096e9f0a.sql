
-- 1. Reshape brand_presets table
ALTER TABLE public.brand_presets
  DROP COLUMN IF EXISTS voice_description,
  DROP COLUMN IF EXISTS tone,
  DROP COLUMN IF EXISTS style;

ALTER TABLE public.brand_presets
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS tone_guidance text,
  ADD COLUMN IF NOT EXISTS example_phrases text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS things_to_avoid text,
  ADD COLUMN IF NOT EXISTS role_guidance text,
  ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;

-- 2. Create team_invites table
CREATE TABLE IF NOT EXISTS public.team_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL,
  code text NOT NULL UNIQUE,
  role_to_assign text NOT NULL DEFAULT 'member',
  expires_at timestamp with time zone NOT NULL,
  created_by uuid NOT NULL,
  redeemed_by uuid,
  redeemed_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.team_invites ENABLE ROW LEVEL SECURITY;

-- Team members can view their team's invites
CREATE POLICY "Team members can view invites"
  ON public.team_invites FOR SELECT
  TO authenticated
  USING (is_team_member(auth.uid(), team_id));

-- Team members can create invites
CREATE POLICY "Team members can create invites"
  ON public.team_invites FOR INSERT
  TO authenticated
  WITH CHECK (is_team_member(auth.uid(), team_id) AND created_by = auth.uid());

-- Any authenticated user can read an invite by code (for redemption lookup)
CREATE POLICY "Anyone can look up invite by code"
  ON public.team_invites FOR SELECT
  TO authenticated
  USING (true);

-- Authenticated users can redeem (update redeemed_by)
CREATE POLICY "Users can redeem invites"
  ON public.team_invites FOR UPDATE
  TO authenticated
  USING (redeemed_by IS NULL)
  WITH CHECK (redeemed_by = auth.uid());
