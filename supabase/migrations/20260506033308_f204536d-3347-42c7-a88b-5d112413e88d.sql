
-- Revoke anon execute on security definer functions
REVOKE EXECUTE ON FUNCTION public.is_team_member FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user FROM anon, authenticated;

-- Fix the overly permissive teams insert policy
DROP POLICY "Authenticated users can create teams" ON public.teams;
CREATE POLICY "Authenticated users can create teams" ON public.teams FOR INSERT TO authenticated WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.team_members tm WHERE tm.team_id = id AND tm.user_id = auth.uid()
  )
  OR NOT EXISTS (SELECT 1 FROM public.teams t WHERE t.id = id)
);
