import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Loader2, Copy, Check, Sparkles, ChevronRight, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import ReactMarkdown from 'react-markdown';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  streaming?: boolean;
}

type TextBlock = { type: 'text'; content: string };
type QuestionBlock = { type: 'question'; text: string; options: string[]; otherLabel: string };
type FinalPromptBlock = { type: 'final_prompt'; content: string };
type ExplanationBlock = { type: 'explanation'; content: string };
type TweaksBlock = { type: 'tweaks'; content: string };
type ContentBlock = TextBlock | QuestionBlock | FinalPromptBlock | ExplanationBlock | TweaksBlock;

interface Props {
  glossary?: Array<{ khmer_term: string; english_translation: string }>;
}

// ─── XML Parsing ──────────────────────────────────────────────────────────────

function parseQuestion(inner: string): QuestionBlock {
  const optionsMatch = inner.match(/<options>([\s\S]*?)<\/options>/);
  const otherMatch = inner.match(/<other>([\s\S]*?)<\/other>/);
  const options = optionsMatch
    ? optionsMatch[1].split('\n').map(l => l.trim()).filter(Boolean)
    : [];
  const otherLabel = otherMatch ? otherMatch[1].trim() : 'Or describe in your own words';
  const text = inner
    .replace(/<options>[\s\S]*?<\/options>/, '')
    .replace(/<other>[\s\S]*?<\/other>/, '')
    .trim();
  return { type: 'question', text, options, otherLabel };
}

function parseContent(content: string): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  const tagRegex = /<(question|final_prompt|explanation|tweaks)>([\s\S]*?)<\/\1>/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      const text = content.slice(lastIndex, match.index).trim();
      if (text) blocks.push({ type: 'text', content: text });
    }
    const tag = match[1] as ContentBlock['type'];
    const inner = match[2].trim();
    if (tag === 'question') {
      blocks.push(parseQuestion(inner));
    } else {
      blocks.push({ type: tag, content: inner } as FinalPromptBlock | ExplanationBlock | TweaksBlock);
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    const text = content.slice(lastIndex).trim();
    if (text) blocks.push({ type: 'text', content: text });
  }

  return blocks.length > 0 ? blocks : [{ type: 'text', content }];
}

// ─── Block Renderers ──────────────────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={handleCopy}>
      {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
    </Button>
  );
}

function QuestionCard({ block, onSend, disabled }: { block: QuestionBlock; onSend: (text: string) => void; disabled: boolean }) {
  const [custom, setCustom] = useState('');
  return (
    <div className="bg-card border rounded-xl p-4 space-y-3 shadow-sm">
      <p className="text-sm font-medium leading-snug text-foreground">{block.text}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {block.options.map((opt, i) => (
          <button
            key={i}
            disabled={disabled}
            onClick={() => onSend(opt)}
            className={cn(
              'text-left px-3 py-2 text-sm rounded-lg border transition-colors',
              'bg-muted/40 hover:bg-primary/10 hover:border-primary/40 hover:text-primary',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              'flex items-center gap-2 group'
            )}
          >
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary shrink-0" />
            <span>{opt}</span>
          </button>
        ))}
      </div>
      <div className="flex gap-2 pt-1 border-t border-dashed">
        <Input
          value={custom}
          onChange={e => setCustom(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && custom.trim()) {
              onSend(custom.trim());
              setCustom('');
            }
          }}
          placeholder={block.otherLabel}
          disabled={disabled}
          className="text-sm h-8"
        />
        <Button
          size="sm"
          variant="outline"
          disabled={!custom.trim() || disabled}
          onClick={() => { onSend(custom.trim()); setCustom(''); }}
          className="shrink-0 h-8"
        >
          <Send className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}

function FinalPromptCard({ block }: { block: FinalPromptBlock }) {
  return (
    <div className="rounded-xl border border-primary/20 bg-gradient-to-br from-primary/5 via-background to-primary/5 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-primary/10 bg-primary/5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold text-primary">Generated Prompt</span>
        </div>
        <CopyButton text={block.content} />
      </div>
      <pre className="px-4 py-3 text-xs font-mono text-foreground/90 whitespace-pre-wrap break-words leading-relaxed bg-muted/20">
        {block.content}
      </pre>
      <div className="px-4 py-2.5 border-t border-primary/10 bg-primary/5 flex gap-2 flex-wrap">
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-xs gap-1.5"
          onClick={() => {
            const url = `https://chatgpt.com/?q=${encodeURIComponent(block.content)}`;
            window.open(url, '_blank');
          }}
        >
          Open in ChatGPT
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-xs gap-1.5"
          onClick={() => {
            const url = `https://claude.ai/new?q=${encodeURIComponent(block.content)}`;
            window.open(url, '_blank');
          }}
        >
          Open in Claude
        </Button>
      </div>
    </div>
  );
}

function ExplanationCard({ block }: { block: ExplanationBlock }) {
  return (
    <div className="rounded-xl border bg-muted/30 overflow-hidden shadow-sm">
      <div className="px-4 py-2.5 border-b bg-muted/40">
        <span className="text-sm font-semibold text-foreground">Why this works</span>
      </div>
      <div className="px-4 py-3 prose prose-sm dark:prose-invert max-w-none text-sm [&_strong]:text-foreground [&_p]:my-1.5 [&_ul]:my-1.5">
        <ReactMarkdown>{block.content}</ReactMarkdown>
      </div>
    </div>
  );
}

function TweaksCard({ block }: { block: TweaksBlock }) {
  return (
    <div className="rounded-xl border bg-muted/20 overflow-hidden shadow-sm">
      <div className="px-4 py-2.5 border-b bg-muted/30">
        <span className="text-sm font-semibold text-foreground">Suggested Tweaks</span>
      </div>
      <div className="px-4 py-3 prose prose-sm dark:prose-invert max-w-none text-sm [&_strong]:text-foreground [&_p]:my-1.5 [&_ul]:my-1.5 [&_li]:my-0.5">
        <ReactMarkdown>{block.content}</ReactMarkdown>
      </div>
    </div>
  );
}

function AssistantBlocks({ content, onSend, disabled }: { content: string; onSend: (text: string) => void; disabled: boolean }) {
  const blocks = parseContent(content);
  return (
    <div className="space-y-3 max-w-[90%]">
      {blocks.map((block, i) => {
        if (block.type === 'text') {
          return (
            <div key={i} className="bg-muted rounded-xl px-4 py-3 text-sm text-foreground leading-relaxed whitespace-pre-wrap">
              {block.content}
            </div>
          );
        }
        if (block.type === 'question') {
          return <QuestionCard key={i} block={block} onSend={onSend} disabled={disabled} />;
        }
        if (block.type === 'final_prompt') {
          return <FinalPromptCard key={i} block={block} />;
        }
        if (block.type === 'explanation') {
          return <ExplanationCard key={i} block={block} />;
        }
        if (block.type === 'tweaks') {
          return <TweaksCard key={i} block={block} />;
        }
        return null;
      })}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

const GREETING = `Hi! I'm your AI Prompt Engineer. Tell me what you want to create — a social post, email, image, code snippet, lesson plan, or anything else — and I'll craft you a clean, copy-paste-ready prompt to use in ChatGPT, Claude, Midjourney, or any AI tool.

What do you want to build today? / តើអ្នកចង់បង្កើតអ្វី?`;

export default function PromptEngineerChat({ glossary = [] }: Props) {
  const [messages, setMessages] = useState<Message[]>([
    { id: 'greeting', role: 'assistant', content: GREETING },
  ]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    const userMsg: Message = { id: `u-${Date.now()}`, role: 'user', content: trimmed };
    const assistantId = `a-${Date.now() + 1}`;

    setMessages(prev => [
      ...prev,
      userMsg,
      { id: assistantId, role: 'assistant', content: '', streaming: true },
    ]);
    setInput('');
    setIsStreaming(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token ?? '';

      // Build history (exclude empty streaming message just added)
      const history = [...messages, userMsg]
        .filter(m => m.content)
        .map(m => ({ role: m.role, content: m.content }));

      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/prompt-engineer`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ messages: history, glossary }),
          signal: controller.signal,
        }
      );

      if (!resp.ok) {
        let errMsg = 'Something went wrong. Please try again.';
        try {
          const body = await resp.json();
          errMsg = body.error || errMsg;
        } catch { /* ignore */ }
        if (resp.status === 429 || resp.status === 402) toast.error(errMsg);
        setMessages(prev => prev.map(m =>
          m.id === assistantId ? { ...m, content: errMsg, streaming: false } : m
        ));
        return;
      }

      if (!resp.body) {
        setMessages(prev => prev.map(m =>
          m.id === assistantId ? { ...m, content: 'No response received.', streaming: false } : m
        ));
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = '';
      let fullContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf('\n')) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);
          if (line.endsWith('\r')) line = line.slice(0, -1);
          if (!line.startsWith('data: ')) continue;
          const jsonStr = line.slice(6).trim();
          if (jsonStr === '[DONE]') continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const chunk = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (chunk) {
              fullContent += chunk;
              setMessages(prev => prev.map(m =>
                m.id === assistantId ? { ...m, content: fullContent } : m
              ));
            }
          } catch { /* partial JSON, skip */ }
        }
      }

      setMessages(prev => prev.map(m =>
        m.id === assistantId ? { ...m, streaming: false } : m
      ));
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      console.error('prompt-engineer error:', err);
      setMessages(prev => prev.map(m =>
        m.id === assistantId
          ? { ...m, content: 'Connection error. Please try again.', streaming: false }
          : m
      ));
    } finally {
      setIsStreaming(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [messages, isStreaming, glossary]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  return (
    <div className="flex flex-col h-full rounded-xl border bg-background shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b bg-muted/30 shrink-0">
        <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center shrink-0">
          <Wand2 className="w-4 h-4 text-primary-foreground" />
        </div>
        <div>
          <p className="text-sm font-semibold leading-none">AI Prompt Engineer</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">4D Method · Bilingual</p>
        </div>
        {isStreaming && (
          <div className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>Thinking...</span>
          </div>
        )}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              'flex',
              msg.role === 'user' ? 'justify-end' : 'justify-start'
            )}
          >
            {msg.role === 'user' ? (
              <div className="bg-primary text-primary-foreground rounded-xl px-4 py-2.5 text-sm max-w-[80%] leading-relaxed whitespace-pre-wrap">
                {msg.content}
              </div>
            ) : msg.streaming ? (
              <div className="max-w-[90%] space-y-2">
                {msg.content ? (
                  <div className="bg-muted rounded-xl px-4 py-3 text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                    {msg.content}
                    <span className="inline-block w-0.5 h-4 bg-primary ml-0.5 animate-pulse align-middle" />
                  </div>
                ) : (
                  <div className="bg-muted rounded-xl px-4 py-3 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">Thinking...</span>
                  </div>
                )}
              </div>
            ) : (
              <AssistantBlocks
                content={msg.content}
                onSend={sendMessage}
                disabled={isStreaming}
              />
            )}
          </div>
        ))}
      </div>

      {/* Input */}
      <div className="border-t p-3 flex gap-2 shrink-0 bg-muted/10">
        <Textarea
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Describe what you want to create... (English or ភាសាខ្មែរ)"
          className="min-h-[44px] max-h-[120px] resize-none text-sm font-khmer"
          rows={1}
          disabled={isStreaming}
        />
        <Button
          size="icon"
          onClick={() => sendMessage(input)}
          disabled={!input.trim() || isStreaming}
          className="shrink-0 h-11 w-11"
        >
          <Send className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
