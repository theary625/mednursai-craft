import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';

export default function JoinTeamPage() {
  const { code } = useParams<{ code: string }>();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error' | 'expired' | 'already'>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (authLoading || !code) return;
    if (!user) return; // AuthPage will show

    (async () => {
      try {
        // Look up invite
        const { data: invite, error: lookupErr } = await supabase
          .from('team_invites')
          .select('*')
          .eq('code', code)
          .single();

        if (lookupErr || !invite) {
          setErrorMsg('Invalid invite code.');
          setStatus('error');
          return;
        }

        if (invite.redeemed_by) {
          setErrorMsg('This invite has already been used.');
          setStatus('already');
          return;
        }

        if (new Date(invite.expires_at) < new Date()) {
          setErrorMsg('This invite has expired.');
          setStatus('expired');
          return;
        }

        // Check if already a team member
        const { data: existing } = await supabase
          .from('team_members')
          .select('id')
          .eq('team_id', invite.team_id)
          .eq('user_id', user.id)
          .maybeSingle();

        if (existing) {
          setErrorMsg('You are already a member of this team.');
          setStatus('already');
          return;
        }

        // Add to team
        const { error: joinErr } = await supabase.from('team_members').insert({
          team_id: invite.team_id,
          user_id: user.id,
          role: invite.role_to_assign,
        });

        if (joinErr) throw joinErr;

        // Mark invite as redeemed
        await supabase.from('team_invites').update({
          redeemed_by: user.id,
          redeemed_at: new Date().toISOString(),
        }).eq('id', invite.id);

        // Update user's current team
        await supabase.from('profiles').update({
          current_team_id: invite.team_id,
        }).eq('user_id', user.id);

        setStatus('success');
        toast.success('You have joined the team!');
      } catch (err: any) {
        setErrorMsg(err.message || 'Failed to join team');
        setStatus('error');
      }
    })();
  }, [user, authLoading, code]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center">Join Team</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4">
          {status === 'loading' && (
            <>
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Processing invite...</p>
            </>
          )}
          {status === 'success' && (
            <>
              <CheckCircle className="w-12 h-12 text-green-500" />
              <p className="text-sm font-medium">You've successfully joined the team!</p>
              <Button onClick={() => navigate('/')}>Go to Dashboard</Button>
            </>
          )}
          {(status === 'error' || status === 'expired' || status === 'already') && (
            <>
              <XCircle className="w-12 h-12 text-destructive" />
              <p className="text-sm text-muted-foreground">{errorMsg}</p>
              <Button variant="outline" onClick={() => navigate('/')}>Go to Dashboard</Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
