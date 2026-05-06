import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MARKETING_SYSTEM = `You are a field-extraction assistant for a marketing prompt builder. Your job is to parse user messages and extract structured fields.

TARGET FIELDS (extract into this JSON shape):
Required: topic (string), audience (string), format (string), goal (string)
Optional: role (string), experience (string), brandVoice (string), keyMessage (string), background (string), avoid (string), toneRestrictions (string[]), complianceFlags (string[]), length (string), tone (string[]), language (string), cta (string), variations (number)

RULES:
- Extract what the user has clearly stated.
- Make reasonable defaults: "Facebook post" implies format="Facebook post", length="Medium (100–200 words)". "Instagram reel" implies format="Instagram Reel script".
- For required fields where intent is genuinely unclear, set next_question to ONE focused follow-up.
- Priority order for missing required fields: topic → audience → format → goal → tone.
- Once all required fields are populated, set readiness to "ready" and next_question to null.
- For refinements (e.g. "make it shorter"), update the relevant field.
- Return ONLY valid JSON with this exact shape:
{
  "updated_fields": { ... partial fields ... },
  "next_question": "string or null",
  "readiness": "gathering" | "ready",
  "confidence_notes": "optional string"
}

FEW-SHOT EXAMPLES:

User: "Facebook post for our IV cannulation course launching June, targeting Cambodian nurses"
→ {"updated_fields":{"topic":"IV cannulation course launching June","audience":"Cambodian nurses","format":"Facebook post","length":"Medium (100–200 words)"},"next_question":"What's the main goal — enrollment, awareness, or something else?","readiness":"gathering"}

User: "enrollment"
→ {"updated_fields":{"goal":"Course enrollment"},"next_question":null,"readiness":"ready"}

User: "make the tone more friendly"
→ {"updated_fields":{"tone":["Friendly"]},"next_question":null,"readiness":"ready"}`;

const LONGFORM_SYSTEM = `You are a field-extraction assistant for a long-form writing prompt builder. Your job is to parse user messages and extract structured fields.

TARGET FIELDS (extract into this JSON shape):
Required: topic (string), audience (string), format (string), wordCount (string)
Optional: role (string), experience (string), clinicalAuthority (string), brandVoice (string), readerGoal (string), keyQuestions (string), sourcesContext (string), avoid (string), toneRestrictions (string[]), complianceFlags (string[]), readingLevel (string), structure (string[]), tone (string[]), language (string), cta (string), seoKeywords (string)

RULES:
- Extract what the user has clearly stated.
- Make reasonable defaults: "blog post" implies format="Blog post", wordCount="Medium (500–1000)".
- Priority order for missing required fields: topic → audience → format → wordCount.
- Once all required fields are populated, set readiness to "ready" and next_question to null.
- For refinements, update the relevant field.
- Return ONLY valid JSON:
{
  "updated_fields": { ... },
  "next_question": "string or null",
  "readiness": "gathering" | "ready",
  "confidence_notes": "optional string"
}

FEW-SHOT EXAMPLES:

User: "Write a blog post about wound care best practices for nursing students"
→ {"updated_fields":{"topic":"Wound care best practices","audience":"Nursing students","format":"Blog post","wordCount":"Medium (500–1000)"},"next_question":null,"readiness":"ready"}

User: "make it longer, around 2000 words"
→ {"updated_fields":{"wordCount":"Very long (2000+)"},"next_question":null,"readiness":"ready"}`;

const TEXTTOIMAGE_SYSTEM = `You are a field-extraction assistant for a text-to-image prompt builder. Your job is to parse user messages and extract structured fields for image generation prompts.

TARGET FIELDS (extract into this JSON shape):
Required: subject (string), visualStyle (string), aspectRatio (string), targetTool (string)
Optional: styleStrength (string), brandVoice (string), scene (string), composition (string), moodAtmosphere (string), thingsToExclude (string), commonExclusions (string[]), styleAvoid (string[]), lighting (string), colorPalette (string), quality (string[])

RULES:
- Extract what the user has clearly stated.
- Default targetTool to "Midjourney" if not specified.
- Default visualStyle to "Editorial photography" if not specified.
- Default aspectRatio to "1:1 (Instagram square)" if not specified.
- Priority order: subject → visualStyle → aspectRatio → targetTool.
- Once subject is populated, set readiness to "ready" (other fields have good defaults).
- Return ONLY valid JSON:
{
  "updated_fields": { ... },
  "next_question": "string or null",
  "readiness": "gathering" | "ready",
  "confidence_notes": "optional string"
}

FEW-SHOT EXAMPLES:

User: "A nurse caring for a patient in a hospital, warm and inviting"
→ {"updated_fields":{"subject":"A nurse caring for a patient","scene":"hospital","moodAtmosphere":"Warm & inviting"},"next_question":null,"readiness":"ready"}

User: "make it cinematic style for Instagram story"
→ {"updated_fields":{"visualStyle":"Cinematic","aspectRatio":"9:16 (Reel/Story)"},"next_question":null,"readiness":"ready"}`;

function getSystemPrompt(mode: string): string {
  switch (mode) {
    case "long-form-writing": return LONGFORM_SYSTEM;
    case "text-to-image": return TEXTTOIMAGE_SYSTEM;
    default: return MARKETING_SYSTEM;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Auth
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { mode, messages, current_fields, glossary } = await req.json() as {
      mode: string;
      messages: Array<{ role: string; content: string }>;
      current_fields: Record<string, unknown>;
      glossary?: Array<{ khmer_term: string; english_translation: string }>;
    };

    if (!mode || !messages?.length) {
      return new Response(JSON.stringify({ error: "mode and messages are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Rate limit: reuse runs table counting for the user
    const serviceClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = getSystemPrompt(mode);

    // Build context message with current fields and glossary
    let contextMsg = `Current extracted fields so far: ${JSON.stringify(current_fields)}`;
    if (glossary?.length) {
      contextMsg += `\n\nGlossary (preserve these terms): ${glossary.map(g => `${g.khmer_term} = ${g.english_translation}`).join(", ")}`;
    }

    const aiMessages = [
      { role: "system", content: systemPrompt },
      { role: "system", content: contextMsg },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ];

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: aiMessages,
        temperature: 0.1,
      }),
    });

    if (!aiResponse.ok) {
      const status = aiResponse.status;
      if (status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limited. Try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errText = await aiResponse.text();
      console.error("AI gateway error:", status, errText);
      return new Response(
        JSON.stringify({ error: "Extraction failed" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const aiData = await aiResponse.json();
    const rawContent = aiData.choices?.[0]?.message?.content ?? "";

    // Parse JSON from the response (may be wrapped in markdown code blocks)
    let parsed: Record<string, unknown>;
    try {
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawContent);
    } catch {
      console.error("Failed to parse extraction response:", rawContent);
      parsed = {
        updated_fields: {},
        next_question: "I didn't quite understand. Could you describe what you'd like to create?",
        readiness: "gathering",
      };
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("extract-fields error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
