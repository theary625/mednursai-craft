import { memo, useMemo, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Copy, Loader2, Square, RotateCcw, ThumbsUp, ThumbsDown, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useState } from 'react';
import type { RunStatus } from '@/hooks/useRunPrompt';

interface Props {
  output: string;
  status: RunStatus;
  errorMessage: string | null;
  runId: string | null;
  onCancel: () => void;
  onRetry: () => void;
}

function splitVariations(text: string): string[] {
  // Split on numbered headings like "1." "2." "3." at the start of a line
  const parts = text.split(/(?=^(?:\*\*)?[0-9]+[\.\)]\s)/m).filter(p => p.trim());
  return parts.length > 1 ? parts : [text];
}

function RunOutputPanel({ output, status, errorMessage, runId, onCancel, onRetry }: Props) {
  const [rating, setRating] = useState<'up' | 'down' | null>(null);
  const [ratingLoading, setRatingLoading] = useState(false);

  // Reset rating when a new run starts
  useEffect(() => {
    setRating(null);
  }, [runId]);

  const variations = useMemo(() => (status === 'done' ? splitVariations(output) : []), [output, status]);
  const showVariations = status === 'done' && variations.length > 1;

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text.trim());
    toast.success('Copied!');
  };

  const handleRating = async (value: 'up' | 'down') => {
    if (!runId || ratingLoading) return;
    setRatingLoading(true);
    const newRating = rating === value ? null : value;
    const { error } = await supabase
      .from('runs')
      .update({ rating: newRating })
      .eq('id', runId);
    setRatingLoading(false);
    if (error) {
      toast.error('Failed to save rating');
    } else {
      setRating(newRating);
    }
  };

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3 mt-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm text-primary">Test Output</h3>
        <div className="flex items-center gap-2">
          {status === 'streaming' && (
            <Button size="sm" variant="destructive" onClick={onCancel} className="h-7 text-xs gap-1">
              <Square className="w-3 h-3" /> Stop
            </Button>
          )}
          {(status === 'done' || status === 'cancelled') && (
            <Button size="sm" variant="outline" onClick={onRetry} className="h-7 text-xs gap-1">
              <RotateCcw className="w-3 h-3" /> Run again
            </Button>
          )}
          {status === 'error' && (
            <Button size="sm" variant="outline" onClick={onRetry} className="h-7 text-xs gap-1">
              <RotateCcw className="w-3 h-3" /> Retry
            </Button>
          )}
        </div>
      </div>

      {/* Error pill */}
      {(status === 'error' || (status === 'cancelled' && errorMessage)) && (
        <div className="flex items-center gap-2 text-xs text-amber-500 bg-amber-500/10 rounded-md px-3 py-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMessage || 'Request was cancelled'}</span>
        </div>
      )}

      {/* Streaming spinner before first token */}
      {status === 'streaming' && !output && (
        <div className="flex items-center gap-2 py-6 justify-center text-muted-foreground text-sm">
          <Loader2 className="w-4 h-4 animate-spin" /> Generating...
        </div>
      )}

      {/* Streaming output (single block) */}
      {status === 'streaming' && output && (
        <div className="bg-muted/50 rounded-md p-3 max-h-[50vh] overflow-y-auto prose prose-sm dark:prose-invert max-w-none">
          <ReactMarkdown>{output}</ReactMarkdown>
          <span className="inline-block w-2 h-4 bg-primary animate-pulse ml-0.5 rounded-sm" />
        </div>
      )}

      {/* Done — variations or single block */}
      {(status === 'done' || status === 'cancelled') && output && (
        <>
          {showVariations ? (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              {variations.map((v, i) => (
                <div key={i} className="rounded-md border bg-muted/30 p-3 relative group">
                  <div className="flex items-center justify-between mb-2">
                    <Badge variant="outline" className="text-xs">Variation {i + 1}</Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 text-xs gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => copyText(v)}
                    >
                      <Copy className="w-3 h-3" /> Copy
                    </Button>
                  </div>
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <ReactMarkdown>{v.trim()}</ReactMarkdown>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-muted/50 rounded-md p-3 max-h-[50vh] overflow-y-auto">
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <ReactMarkdown>{output}</ReactMarkdown>
              </div>
            </div>
          )}

          {/* Actions row */}
          <div className="flex items-center gap-2 pt-1">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs gap-1"
              onClick={() => copyText(output)}
            >
              <Copy className="w-3 h-3" /> Copy all
            </Button>
            <div className="flex-1" />
            {runId && (
              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant={rating === 'up' ? 'default' : 'ghost'}
                  className="h-7 w-7"
                  onClick={() => handleRating('up')}
                  disabled={ratingLoading}
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant={rating === 'down' ? 'default' : 'ghost'}
                  className="h-7 w-7"
                  onClick={() => handleRating('down')}
                  disabled={ratingLoading}
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default memo(RunOutputPanel);
