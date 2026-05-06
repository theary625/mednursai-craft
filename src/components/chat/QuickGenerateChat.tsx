import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface ExtractionResult {
  updated_fields: Record<string, unknown>;
  next_question: string | null;
  readiness: 'gathering' | 'ready';
  confidence_notes?: string;
}

interface QuickGenerateChatProps {
  mode: 'marketing' | 'long-form-writing' | 'text-to-image';
  greeting: string;
  currentFields: Record<string, unknown>;
  glossary: Array<{ khmer_term: string; english_translation: string }>;
  onFieldsUpdate: (fields: Record<string, unknown>) => void;
  onReady: () => void;
  loadedTemplateName?: string | null;
}

const MAX_MESSAGES = 24; // 12 user messages = 24 total with assistant

export default function QuickGenerateChat({
  mode,
  greeting,
  currentFields,
  glossary,
  onFieldsUpdate,
  onReady,
  loadedTemplateName,
}: QuickGenerateChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'assistant', content: loadedTemplateName
      ? `Loaded template "${loadedTemplateName}". What would you like to change about it?`
      : greeting
    },
  ]);
  const [input, setInput] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fieldsRef = useRef(currentFields);

  // Keep fieldsRef in sync
  useEffect(() => {
    fieldsRef.current = currentFields;
  }, [currentFields]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isExtracting]);

  // If loaded template has enough fields, mark ready
  useEffect(() => {
    if (loadedTemplateName && !hasGenerated) {
      // Check if key required fields exist
      const f = currentFields as any;
      const hasRequired = mode === 'marketing'
        ? f.topic && f.audience
        : mode === 'long-form-writing'
        ? f.topic && f.audience
        : f.subject;
      if (hasRequired) {
        setHasGenerated(true);
        onReady();
      }
    }
  }, [loadedTemplateName]);

  const addSystemMessage = useCallback((content: string) => {
    setMessages(prev => [...prev, { role: 'system', content }]);
  }, []);

  // Expose addSystemMessage for wizard field edits
  useEffect(() => {
    (window as any).__chatAddSystemMessage = addSystemMessage;
    return () => { delete (window as any).__chatAddSystemMessage; };
  }, [addSystemMessage]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || isExtracting) return;

    const userMsg: ChatMessage = { role: 'user', content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setIsExtracting(true);

    // Cap at max messages
    if (newMessages.filter(m => m.role === 'user').length >= 12) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "I've gathered enough info. Generating your prompt now... / ខ្ញុំបានប្រមូលព័ត៌មានគ្រប់គ្រាន់ហើយ។",
      }]);
      setIsExtracting(false);
      setHasGenerated(true);
      onReady();
      return;
    }

    try {
      // Only send user and assistant messages (not system) for extraction
      const extractionMessages = newMessages
        .filter(m => m.role === 'user' || m.role === 'assistant')
        .map(m => ({ role: m.role, content: m.content }));

      const resp = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/extract-fields`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            mode,
            messages: extractionMessages,
            current_fields: fieldsRef.current,
            glossary,
          }),
        }
      );

      if (!resp.ok) {
        let errMsg = 'Extraction failed';
        try {
          const errBody = await resp.json();
          errMsg = errBody.error || errMsg;
        } catch {}

        if (resp.status === 429) toast.error(errMsg);
        else if (resp.status === 402) toast.error(errMsg);

        setMessages(prev => [...prev, {
          role: 'assistant',
          content: "Sorry, I had trouble understanding that. Could you try again? / សូមអភ័យទោស សូមព្យាយាមម្ដងទៀត។",
        }]);
        setIsExtracting(false);
        return;
      }

      const result: ExtractionResult = await resp.json();

      // Update fields
      if (result.updated_fields && Object.keys(result.updated_fields).length > 0) {
        onFieldsUpdate(result.updated_fields);
      }

      if (result.readiness === 'ready' || !result.next_question) {
        const readyMsg = "Got it! Generating your prompt... / បានយល់! កំពុងបង្កើតប្រយោគរបស់អ្នក...";
        setMessages(prev => [...prev, { role: 'assistant', content: readyMsg }]);
        setHasGenerated(true);
        onReady();

        // After generation, add follow-up
        setTimeout(() => {
          setMessages(prev => [...prev, {
            role: 'assistant',
            content: "Want to tweak anything? You can edit details below or just tell me what to change. / ចង់កែអ្វីទេ? អ្នកអាចកែលម្អិតខាងក្រោម ឬប្រាប់ខ្ញុំ។",
          }]);
        }, 500);
      } else {
        setMessages(prev => [...prev, { role: 'assistant', content: result.next_question! }]);
      }
    } catch (err: any) {
      console.error('Extraction error:', err);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "Something went wrong. Please try again. / មានបញ្ហា សូមព្យាយាមម្ដងទៀត។",
      }]);
    } finally {
      setIsExtracting(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex flex-col h-full rounded-lg border bg-card">
      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[200px] max-h-[50vh]">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={cn(
              'flex',
              msg.role === 'user' ? 'justify-end' : 'justify-start',
              msg.role === 'system' && 'justify-center',
            )}
          >
            <div
              className={cn(
                'rounded-lg px-3 py-2 text-sm max-w-[85%] whitespace-pre-wrap',
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : msg.role === 'system'
                  ? 'bg-muted/50 text-muted-foreground text-xs italic'
                  : 'bg-muted text-foreground',
              )}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {isExtracting && (
          <div className="flex justify-start">
            <div className="bg-muted rounded-lg px-3 py-2 flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span className="text-sm text-muted-foreground">Thinking...</span>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t p-3 flex gap-2">
        <Textarea
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Describe what you want to create... (Khmer or English)"
          className="min-h-[40px] max-h-[100px] resize-none font-khmer text-sm"
          rows={1}
        />
        <Button
          size="icon"
          onClick={sendMessage}
          disabled={!input.trim() || isExtracting}
          className="shrink-0 h-10 w-10"
        >
          <Send className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
