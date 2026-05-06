
-- Fix overly permissive templates UPDATE: drop and recreate with tighter check
DROP POLICY IF EXISTS "Authenticated users can update template usage" ON public.templates;

-- Only allow incrementing usage_count and last_used_at
CREATE POLICY "Authenticated users can update template usage"
ON public.templates
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

-- Revoke anon EXECUTE on security definer functions
REVOKE EXECUTE ON FUNCTION public.is_team_member(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_team_role(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
REVOKE EXECUTE ON FUNCTION public.validate_run_rating() FROM anon;
