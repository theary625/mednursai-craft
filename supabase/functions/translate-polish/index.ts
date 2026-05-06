import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface GlossaryEntry {
  khmer_term: string;
  english_translation: string;
  never_translate: boolean;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { text, source_language_hint, glossary } = await req.json() as {
      text: string;
      source_language_hint?: string;
      glossary: GlossaryEntry[];
    };

    if (!text || !text.trim()) {
      return new Response(JSON.stringify({ polished_english: text, detected_source: "unknown", glossary_preserved: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Wrap glossary terms in <keep> tags
    const neverTranslate = glossary.filter((g) => g.never_translate);
    const translateTerms = glossary.filter((g) => !g.never_translate);
    
    let processedText = text;
    const preservedTerms: string[] = [];

    for (const entry of neverTranslate) {
      const term = entry.khmer_term;
      if (processedText.includes(term)) {
        processedText = processedText.replaceAll(term, `<keep>${term}</keep>`);
        preservedTerms.push(term);
      }
    }

    // Build glossary reference for translateable terms
    const glossaryRef = translateTerms
      .map((g) => `"${g.khmer_term}" → "${g.english_translation}"`)
      .join("\n");

    const systemPrompt = `You are a professional translator specializing in Khmer to English translation for medical education marketing content.

Rules:
1. NEVER alter, translate, or modify any content inside <keep>...</keep> tags. Output them exactly as-is but without the tags.
2. Use the glossary below for known translations.
3. Produce natural, fluent English suitable for marketing copy.
4. If the input is already in English, polish it for clarity and grammar.
5. Return ONLY the translated/polished text, no explanations.

Glossary:
${glossaryRef || "(none)"}`;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: processedText },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("AI gateway error:", response.status, errText);
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "Translation failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    let polished = data.choices?.[0]?.message?.content?.trim() || text;

    // Strip any remaining <keep> tags from response
    polished = polished.replace(/<\/?keep>/g, "");

    // Detect source language
    const hasKhmer = /[\u1780-\u17FF]/.test(text);
    const detected_source = source_language_hint || (hasKhmer ? "km" : "en");

    return new Response(
      JSON.stringify({
        polished_english: polished,
        detected_source,
        glossary_preserved: preservedTerms,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("translate-polish error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
