import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import PromptEngineerChat from '@/components/chat/PromptEngineerChat';

export default function PromptEngineerPage() {
  const { user } = useAuth();

  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('current_team_id').eq('user_id', user!.id).single();
      return data;
    },
    enabled: !!user,
  });

  const teamId = profile?.current_team_id;

  const { data: glossary = [] } = useQuery({
    queryKey: ['glossary', teamId],
    queryFn: async () => {
      const { data } = await supabase
        .from('glossary')
        .select('khmer_term, english_translation')
        .eq('team_id', teamId!);
      return data || [];
    },
    enabled: !!teamId,
  });

  return (
    <div className="h-full flex flex-col p-4 md:p-6 gap-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">AI Prompt Engineer</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Describe what you want to create — get a production-ready prompt for any AI tool.
        </p>
      </div>
      <div className="flex-1 min-h-0">
        <PromptEngineerChat glossary={glossary} />
      </div>
    </div>
  );
}
