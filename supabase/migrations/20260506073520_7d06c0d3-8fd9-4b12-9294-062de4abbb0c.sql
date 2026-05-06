
-- 1. Templates usage tracking columns
ALTER TABLE public.templates ADD COLUMN IF NOT EXISTS usage_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.templates ADD COLUMN IF NOT EXISTS last_used_at timestamp with time zone;

-- Allow authenticated users to update templates (for usage tracking)
CREATE POLICY "Authenticated users can update template usage"
ON public.templates
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

-- 2. Security definer function to get a user's role in a team (avoids recursion)
CREATE OR REPLACE FUNCTION public.get_team_role(_user_id uuid, _team_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.team_members
  WHERE user_id = _user_id AND team_id = _team_id
  LIMIT 1
$$;

-- 3. team_members UPDATE policy: owners and admins can update roles
CREATE POLICY "Admins and owners can update member roles"
ON public.team_members
FOR UPDATE
TO authenticated
USING (
  get_team_role(auth.uid(), team_id) IN ('owner', 'admin')
)
WITH CHECK (
  get_team_role(auth.uid(), team_id) IN ('owner', 'admin')
);

-- 4. team_members DELETE policy: owners and admins can remove members
CREATE POLICY "Admins and owners can remove members"
ON public.team_members
FOR DELETE
TO authenticated
USING (
  get_team_role(auth.uid(), team_id) IN ('owner', 'admin')
);
