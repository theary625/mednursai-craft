import { useState, useRef, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export type RunStatus = 'idle' | 'streaming' | 'done' | 'error' | 'cancelled';

interface UseRunPromptReturn {
  output: string;
  status: RunStatus;
  errorMessage: string | null;
  runId: string | null;
  run: (prompt: string, mode: string, promptId?: string | null) => void;
  cancel: () => void;
  reset: () => void;
}

export function useRunPrompt(): UseRunPromptReturn {
  const [output, setOutput] = useState('');
  const [status, setStatus] = useState<RunStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const cancelledRef = useRef(false);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    controllerRef.current?.abort();
  }, []);

  const reset = useCallback(() => {
    setOutput('');
    setStatus('idle');
    setErrorMessage(null);
    setRunId(null);
    cancelledRef.current = false;
  }, []);

  const run = useCallback(async (prompt: string, mode: string, promptId?: string | null) => {
    controllerRef.current?.abort();
    cancelledRef.current = false;
    setOutput('');
    setErrorMessage(null);
    setRunId(null);
    setStatus('streaming');

    const controller = new AbortController();
    controllerRef.current = controller;

    try {
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/run-prompt`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ prompt, mode, prompt_id: promptId || null }),
          signal: controller.signal,
        }
      );

      if (!resp.ok) {
        let errMsg = 'Something went wrong';
        try {
          const errBody = await resp.json();
          errMsg = errBody.error || errMsg;
        } catch { /* ignore */ }

        // 429 → red toast per spec
        if (resp.status === 429) {
          toast.error(errMsg);
        } else if (resp.status === 402) {
          toast.error(errMsg);
        }

        setErrorMessage(errMsg);
        setStatus('error');
        return;
      }

      if (!resp.body) {
        setErrorMessage('No response stream');
        setStatus('error');
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = '';
      let fullOutput = '';

      // 30s timeout for first token
      let gotFirstToken = false;
      const timeoutId = setTimeout(() => {
        if (!gotFirstToken) {
          controller.abort();
        }
      }, 30_000);

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          textBuffer += decoder.decode(value, { stream: true });

          let newlineIndex: number;
          while ((newlineIndex = textBuffer.indexOf('\n')) !== -1) {
            let line = textBuffer.slice(0, newlineIndex);
            textBuffer = textBuffer.slice(newlineIndex + 1);

            if (line.endsWith('\r')) line = line.slice(0, -1);
            if (line.startsWith(':') || line.trim() === '') continue;
            if (!line.startsWith('data: ')) continue;

            const jsonStr = line.slice(6).trim();
            if (jsonStr === '[DONE]') break;

            try {
              const parsed = JSON.parse(jsonStr);
              const content = parsed.choices?.[0]?.delta?.content as string | undefined;
              if (content) {
                if (!gotFirstToken) {
                  gotFirstToken = true;
                  clearTimeout(timeoutId);
                }
                fullOutput += content;
                setOutput(fullOutput);
              }
            } catch {
              // partial JSON, re-buffer
              textBuffer = line + '\n' + textBuffer;
              break;
            }
          }
        }
      } finally {
        clearTimeout(timeoutId);
      }

      // Flush remaining buffer
      if (textBuffer.trim()) {
        for (let raw of textBuffer.split('\n')) {
          if (!raw) continue;
          if (raw.endsWith('\r')) raw = raw.slice(0, -1);
          if (raw.startsWith(':') || raw.trim() === '') continue;
          if (!raw.startsWith('data: ')) continue;
          const jsonStr = raw.slice(6).trim();
          if (jsonStr === '[DONE]') continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (content) {
              fullOutput += content;
              setOutput(fullOutput);
            }
          } catch { /* ignore */ }
        }
      }

      if (cancelledRef.current) {
        setStatus('cancelled');
      } else {
        setStatus('done');
      }

      // The edge function wrote the run row server-side.
      // Query for the latest run to get the ID for rating updates.
      const { data: latestRun } = await supabase
        .from('runs')
        .select('id')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestRun) setRunId(latestRun.id);

    } catch (err: any) {
      if (err.name === 'AbortError') {
        if (cancelledRef.current) {
          setStatus('cancelled');
        } else {
          // Timeout-triggered abort
          setErrorMessage('Response timed out — try a shorter prompt');
          setStatus('error');
        }
      } else {
        setErrorMessage(err.message || 'Network error — check your connection');
        setStatus('error');
      }
    }
  }, []);

  return { output, status, errorMessage, runId, run, cancel, reset };
}
