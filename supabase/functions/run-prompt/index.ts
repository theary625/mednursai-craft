import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();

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

    // Parse body
    const { prompt, mode, prompt_id } = await req.json() as {
      prompt: string;
      mode: string;
      prompt_id?: string | null;
    };

    if (!prompt?.trim()) {
      return new Response(JSON.stringify({ error: "prompt is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get user's team
    const { data: profile } = await supabase
      .from("profiles")
      .select("current_team_id")
      .eq("user_id", user.id)
      .single();

    const teamId = profile?.current_team_id;

    // Rate limit checks
    const serviceClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const { count: minuteCount } = await serviceClient
      .from("runs")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", new Date(Date.now() - 60_000).toISOString());

    if ((minuteCount ?? 0) >= 5) {
      return new Response(
        JSON.stringify({ error: "Rate limit: max 5 runs per minute. Try again shortly.", retry_after_seconds: 60 }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { count: dayCount } = await serviceClient
      .from("runs")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", new Date(Date.now() - 86_400_000).toISOString());

    if ((dayCount ?? 0) >= 30) {
      return new Response(
        JSON.stringify({ error: "Rate limit: max 30 runs per 24 hours. Try again later.", retry_after_seconds: 3600 }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Call Lovable AI Gateway with streaming
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const model = "google/gemini-2.5-pro";

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content:
              "You are a marketing content specialist for a medical education company called Mednurse. Generate the requested content exactly as instructed. Output only the content, no meta-commentary. If asked for multiple variations, number them clearly (1., 2., 3.).",
          },
          { role: "user", content: prompt },
        ],
        stream: true,
      }),
    });

    if (!aiResponse.ok) {
      const status = aiResponse.status;
      const errText = await aiResponse.text();
      console.error("AI gateway error:", status, errText);

      if (status === 429) {
        return new Response(
          JSON.stringify({ error: "AI service is busy, try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted — contact your administrator." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({ error: "AI generation failed" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // We need to intercept the stream to collect the full output and usage,
    // then write the runs row after the stream ends.
    const reader = aiResponse.body!.getReader();
    const decoder = new TextDecoder();
    let fullOutput = "";
    let tokenEstimate = 0;

    const stream = new ReadableStream({
      async pull(controller) {
        try {
          const { done, value } = await reader.read();
          if (done) {
            // Stream ended — write runs row
            const latencyMs = Date.now() - startTime;
            try {
              await serviceClient.from("runs").insert({
                user_id: user.id,
                team_id: teamId,
                prompt_id: prompt_id || null,
                mode: mode || "marketing",
                prompt_string: prompt,
                response_text: fullOutput,
                model_used: model,
                latency_ms: latencyMs,
                token_estimate: tokenEstimate || Math.ceil(fullOutput.length / 4),
              });
            } catch (dbErr) {
              console.error("Failed to write run:", dbErr);
            }
            controller.close();
            return;
          }

          // Forward the chunk to the client
          controller.enqueue(value);

          // Also parse it to collect the full output
          const text = decoder.decode(value, { stream: true });
          for (const line of text.split("\n")) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data: ") || trimmed === "data: [DONE]") continue;
            try {
              const parsed = JSON.parse(trimmed.slice(6));
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) fullOutput += content;
              // Capture usage if present (some gateways send it in the final chunk)
              if (parsed.usage?.total_tokens) {
                tokenEstimate = parsed.usage.total_tokens;
              }
            } catch {
              // partial JSON, skip
            }
          }
        } catch (err) {
          console.error("Stream read error:", err);
          controller.error(err);
        }
      },
      cancel() {
        reader.cancel();
      },
    });

    return new Response(stream, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    console.error("run-prompt error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
