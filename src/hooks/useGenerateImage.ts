import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export type ImageGenStatus = 'idle' | 'generating' | 'done' | 'error';

interface UseGenerateImageReturn {
  imageUrl: string | null;
  status: ImageGenStatus;
  errorMessage: string | null;
  generate: (prompt: string, promptId?: string | null) => void;
  reset: () => void;
}

export function useGenerateImage(): UseGenerateImageReturn {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<ImageGenStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const generate = useCallback(async (prompt: string, promptId?: string | null) => {
    setStatus('generating');
    setErrorMessage(null);
    setImageUrl(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('Not authenticated');
      }

      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-image`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({ prompt, prompt_id: promptId || null }),
        }
      );

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: 'Image generation failed' }));
        if (resp.status === 429) {
          toast.error(err.error || 'Rate limit reached');
          setErrorMessage(err.error || 'Rate limit reached');
          setStatus('error');
          return;
        }
        if (resp.status === 402) {
          toast.error(err.error || 'Credits exhausted');
          setErrorMessage(err.error || 'Credits exhausted');
          setStatus('error');
          return;
        }
        throw new Error(err.error || 'Image generation failed');
      }

      const data = await resp.json();
      if (data.image_url) {
        setImageUrl(data.image_url);
        setStatus('done');
      } else {
        setErrorMessage('No image was returned. Try adjusting your prompt.');
        setStatus('error');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Image generation failed');
      setStatus('error');
      toast.error(err.message || 'Image generation failed');
    }
  }, []);

  const reset = useCallback(() => {
    setImageUrl(null);
    setStatus('idle');
    setErrorMessage(null);
  }, []);

  return { imageUrl, status, errorMessage, generate, reset };
}
