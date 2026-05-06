import { useRef, useCallback, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface GlossaryEntry {
  khmer_term: string;
  english_translation: string;
  never_translate: boolean;
}

interface TranslateResult {
  polished_english: string;
  detected_source: string;
  glossary_preserved: string[];
}

export function useTranslatePolish(glossary: GlossaryEntry[]) {
  const cache = useRef<Map<string, TranslateResult>>(new Map());
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [unavailable, setUnavailable] = useState(false);

  const translate = useCallback(async (text: string): Promise<TranslateResult | null> => {
    if (!text.trim()) return null;

    const cached = cache.current.get(text);
    if (cached) return cached;

    setPending(prev => new Set(prev).add(text));
    setUnavailable(false);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/translate-polish`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ text, glossary }),
          signal: controller.signal,
        }
      );

      clearTimeout(timeout);

      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

      const result: TranslateResult = await resp.json();
      cache.current.set(text, result);
      return result;
    } catch {
      setUnavailable(true);
      return null;
    } finally {
      setPending(prev => {
        const next = new Set(prev);
        next.delete(text);
        return next;
      });
    }
  }, [glossary]);

  return { translate, pending, unavailable };
}
