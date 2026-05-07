import { useLanguage } from '@/contexts/LanguageContext';
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable/index';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';

const TEST_EMAIL = 'test@gmal.com';
const TEST_PASSWORD = 'test1234';

export default function AuthPage() {
  const { t } = useLanguage();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState(TEST_EMAIL);
  const [password, setPassword] = useState(TEST_PASSWORD);
  const [loading, setLoading] = useState(false);

  const fillTestCredentials = () => {
    setIsSignUp(false);
    setEmail(TEST_EMAIL);
    setPassword(TEST_PASSWORD);
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    const result = await lovable.auth.signInWithOAuth('google', {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      toast.error('Failed to sign in with Google');
      setLoading(false);
      return;
    }
    if (result.redirected) return;
    setLoading(false);
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;

        if (data.session) {
          toast.success('Account created. You are now signed in.');
        } else {
          toast.error('Email confirmation is still enabled in Supabase. Disable it to allow instant signup.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success('Signed in successfully');
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-primary font-english">MednurseAI Studio</h1>
          <p className="text-muted-foreground font-khmer">{t('app.subtitle')}</p>
        </div>

        <div className="rounded-lg border bg-muted/40 p-3 space-y-2 text-sm">
          <p className="font-medium">Test account</p>
          <p className="text-muted-foreground break-all">Email: {TEST_EMAIL}</p>
          <p className="text-muted-foreground">Password: {TEST_PASSWORD}</p>
          <Button type="button" variant="secondary" className="w-full" onClick={fillTestCredentials}>
            Use Test Credentials
          </Button>
        </div>

        <Button
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full bg-primary hover:bg-primary/90"
          size="lg"
        >
          {t('auth.signInGoogle')}
        </Button>

        <div className="flex items-center gap-3">
          <Separator className="flex-1" />
          <span className="text-xs text-muted-foreground">or</span>
          <Separator className="flex-1" />
        </div>

        <form onSubmit={handleEmailAuth} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">{t('auth.email')}</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">{t('auth.password')}</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <Button type="submit" disabled={loading} className="w-full" variant="outline">
            {isSignUp ? t('auth.signUp') : t('auth.signIn')}
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          {isSignUp ? t('auth.hasAccount') : t('auth.noAccount')}{' '}
          <button onClick={() => setIsSignUp(!isSignUp)} className="text-primary underline">
            {isSignUp ? t('auth.signIn') : t('auth.signUp')}
          </button>
        </p>

        {isSignUp && (
          <p className="text-center text-xs text-muted-foreground">
            Instant signup requires Supabase email confirmation to be turned off.
          </p>
        )}
      </div>
    </div>
  );
}
