
-- Teams table
CREATE TABLE public.teams (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Profiles table
CREATE TABLE public.profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  full_name TEXT,
  avatar_url TEXT,
  current_team_id UUID REFERENCES public.teams(id),
  ui_language TEXT NOT NULL DEFAULT 'km',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Team members
CREATE TABLE public.team_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  team_id UUID REFERENCES public.teams(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(team_id, user_id)
);

-- Brand presets
CREATE TABLE public.brand_presets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  team_id UUID REFERENCES public.teams(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  voice_description TEXT,
  tone TEXT,
  style TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Prompts
CREATE TABLE public.prompts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  team_id UUID REFERENCES public.teams(id) ON DELETE CASCADE NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  mode TEXT NOT NULL,
  fields_json JSONB NOT NULL DEFAULT '{}',
  output_string TEXT NOT NULL DEFAULT '',
  tags TEXT[] DEFAULT '{}',
  is_template BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Glossary
CREATE TABLE public.glossary (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  team_id UUID REFERENCES public.teams(id) ON DELETE CASCADE NOT NULL,
  khmer_term TEXT NOT NULL,
  english_translation TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Runs
CREATE TABLE public.runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  prompt_id UUID REFERENCES public.prompts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  model TEXT NOT NULL DEFAULT 'google/gemini-3-flash-preview',
  response_text TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.glossary ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.runs ENABLE ROW LEVEL SECURITY;

-- Helper function: check if user is member of a team
CREATE OR REPLACE FUNCTION public.is_team_member(_user_id UUID, _team_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.team_members
    WHERE user_id = _user_id AND team_id = _team_id
  )
$$;

-- Profiles: users can read/update their own profile
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- Teams: members can view their teams
CREATE POLICY "Team members can view teams" ON public.teams FOR SELECT TO authenticated USING (public.is_team_member(auth.uid(), id));
CREATE POLICY "Authenticated users can create teams" ON public.teams FOR INSERT TO authenticated WITH CHECK (true);

-- Team members: members can view team members of their teams
CREATE POLICY "Team members can view members" ON public.team_members FOR SELECT TO authenticated USING (public.is_team_member(auth.uid(), team_id));
CREATE POLICY "Team members can insert members" ON public.team_members FOR INSERT TO authenticated WITH CHECK (public.is_team_member(auth.uid(), team_id) OR user_id = auth.uid());

-- Brand presets: team members can CRUD
CREATE POLICY "Team members can view presets" ON public.brand_presets FOR SELECT TO authenticated USING (public.is_team_member(auth.uid(), team_id));
CREATE POLICY "Team members can insert presets" ON public.brand_presets FOR INSERT TO authenticated WITH CHECK (public.is_team_member(auth.uid(), team_id));
CREATE POLICY "Team members can update presets" ON public.brand_presets FOR UPDATE TO authenticated USING (public.is_team_member(auth.uid(), team_id));
CREATE POLICY "Team members can delete presets" ON public.brand_presets FOR DELETE TO authenticated USING (public.is_team_member(auth.uid(), team_id));

-- Prompts: team members can CRUD
CREATE POLICY "Team members can view prompts" ON public.prompts FOR SELECT TO authenticated USING (public.is_team_member(auth.uid(), team_id));
CREATE POLICY "Team members can insert prompts" ON public.prompts FOR INSERT TO authenticated WITH CHECK (public.is_team_member(auth.uid(), team_id));
CREATE POLICY "Team members can update prompts" ON public.prompts FOR UPDATE TO authenticated USING (public.is_team_member(auth.uid(), team_id));
CREATE POLICY "Team members can delete prompts" ON public.prompts FOR DELETE TO authenticated USING (public.is_team_member(auth.uid(), team_id));

-- Glossary: team members can CRUD
CREATE POLICY "Team members can view glossary" ON public.glossary FOR SELECT TO authenticated USING (public.is_team_member(auth.uid(), team_id));
CREATE POLICY "Team members can insert glossary" ON public.glossary FOR INSERT TO authenticated WITH CHECK (public.is_team_member(auth.uid(), team_id));
CREATE POLICY "Team members can update glossary" ON public.glossary FOR UPDATE TO authenticated USING (public.is_team_member(auth.uid(), team_id));
CREATE POLICY "Team members can delete glossary" ON public.glossary FOR DELETE TO authenticated USING (public.is_team_member(auth.uid(), team_id));

-- Runs: users can view their own runs
CREATE POLICY "Users can view own runs" ON public.runs FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can insert own runs" ON public.runs FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- Trigger to auto-create profile and default team on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_team_id UUID;
BEGIN
  -- Create default team
  INSERT INTO public.teams (name) VALUES (COALESCE(NEW.raw_user_meta_data->>'full_name', 'My Team') || '''s Team')
  RETURNING id INTO new_team_id;
  
  -- Create profile
  INSERT INTO public.profiles (user_id, full_name, avatar_url, current_team_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', ''),
    new_team_id
  );
  
  -- Add user as team member
  INSERT INTO public.team_members (team_id, user_id, role) VALUES (new_team_id, NEW.id, 'admin');
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
