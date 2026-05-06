
# Slice 5: "Try it now" Runner

## 1. Model Choice

**Recommended: `google/gemini-2.5-pro`**

This is the top-tier Gemini model — strongest at complex reasoning and large context. For generating marketing/educational content that may mix Khmer and English, quality matters more than speed. The prompt can be long (full 4D wizard output) and the expected output is creative copy, so the extra reasoning depth pays off.

Slice 3's translation job uses `gemini-2.5-flash` (fast, cheap, simple task). This is a different use case — we want the best copy quality we can get.

## 2. Streaming vs Blocking

**Streaming via SSE.** The edge function will pass `stream: true` to the gateway and pipe the raw SSE stream back to the client. This is a well-supported pattern through edge functions.

Gotchas to handle:
- The edge function must return `Content-Type: text/event-stream` and forward the gateway's `ReadableStream` body directly — no buffering.
- The client parses SSE line-by-line using the standard pattern (handle `data: [DONE]`, partial JSON across chunks, CRLF).
- The `runs` table row is written **after** the stream completes (in a `finally` block on the client side, or via a second non-streaming call).

## 3. Edge Function: `/run-prompt`

**Input:**
```json
{
  "prompt": "string (the full assembled English prompt)",
  "mode": "string (e.g. 'marketing')",
  "prompt_id": "string | null (UUID of saved prompt, if any)"
}
```

**Behavior:**
1. Validate input (prompt non-empty, mode is a known value).
2. Authenticate the user from the JWT.
3. Rate-limit check: query `runs` table — reject with 429 if limits exceeded (see section 5).
4. Call Lovable AI Gateway with `stream: true`, model `google/gemini-2.5-pro`.
5. System prompt: "You are a marketing content specialist for a medical education company. Generate the requested content exactly as instructed. Output only the content, no meta-commentary."
6. Pipe the SSE stream back to the client.
7. The **client** collects the full output and then calls a second small request (or direct Supabase insert) to write the `runs` row with the completed text and timing.

**Output:** Raw SSE stream (same format as gateway).

## 4. `runs` Table Schema Update

The existing `runs` table has: `id, prompt_id, user_id, model, response_text, created_at`.

We need to **alter** it to add the missing columns:

```sql
ALTER TABLE public.runs
  ADD COLUMN team_id uuid NOT NULL DEFAULT '00000000-...',  -- backfill then add FK
  ADD COLUMN mode text NOT NULL DEFAULT 'marketing',
  ADD COLUMN prompt_string text NOT NULL DEFAULT '',
  ADD COLUMN model_used text NOT NULL DEFAULT 'google/gemini-2.5-pro',
  ADD COLUMN latency_ms integer,
  ADD COLUMN token_estimate integer,
  ADD COLUMN rating text CHECK (rating IN ('up', 'down')) DEFAULT NULL;
```

- Rename `model` to `model_used` (or keep both — simpler to just add `model_used` and deprecate `model`).
- `response_text` already exists, maps to `output_string` in the spec. We'll keep the existing column name.
- Drop the old default on `model`.

**RLS updates:**
- SELECT: scoped to user's team via `is_team_member(auth.uid(), team_id)`.
- INSERT: authenticated users, `WITH CHECK (user_id = auth.uid())`.
- UPDATE: authenticated users, only `rating` column (for thumbs feedback) — `USING (user_id = auth.uid())`.
- DELETE: none.

## 5. Cost Caps and Rate Limiting

**Limits:**
- 30 runs per user per rolling 24 hours.
- 5 runs per user per rolling 1 minute.

**Implementation:** In the `/run-prompt` edge function, before calling the gateway, run two `count(*)` queries against `runs`:

```sql
SELECT count(*) FROM runs WHERE user_id = $1 AND created_at > now() - interval '24 hours';
SELECT count(*) FROM runs WHERE user_id = $1 AND created_at > now() - interval '1 minute';
```

No separate counter table needed — the `runs` table is the source of truth and these queries are fast with an index on `(user_id, created_at)`.

**On limit hit:**
- Edge function returns 429 with `{ error: "Rate limit: max 30 runs per day", retry_after_seconds: N }`.
- Client shows an error toast: "You've reached the run limit. Try again in X minutes."
- The "Try it now" button is greyed out with a tooltip showing remaining cooldown.

**Index:** `CREATE INDEX idx_runs_user_created ON runs (user_id, created_at DESC);`

## 6. UI Placement

**Recommended: (a) Inline below the Generated Prompt panel**, expanding the right column.

Reasons:
- The user can still see and scroll to the prompt textarea above while output streams below.
- No overlay that blocks editing.
- A drawer would obscure the wizard on mobile; a modal blocks everything.
- The right column already scrolls independently, so adding content below is natural.

Layout:
- A "Try it now" button appears in the button row (next to Copy, ChatGPT, Claude, Save).
- On click, a new `<RunOutputPanel>` component renders below `MarketingPromptPanel`.
- While streaming, a pulsing cursor indicator shows progress.
- After completion, the output stays visible until the user dismisses it or starts a new run.

## 7. Variations Handling

**Confirmed: one API call, model produces all variations in one response.**

The assembled prompt already contains "Provide N variations, numbered 1., 2., 3." — the model handles this naturally.

**Rendering:** Parse the streamed output as markdown. Visually separate variations by detecting `1.`, `2.`, `3.` headings (or `---` dividers). Use a simple regex split after streaming completes to render each variation in its own card/section. During streaming, render as a single flowing markdown block.

## 8. Thumbs Up/Down Feedback

- **Placement:** One pair of thumbs buttons for the entire run (not per-variation). Appears at the bottom of the output panel after streaming completes.
- **On click:** PATCH `runs.rating` to `'up'` or `'down'`. Show a subtle checkmark confirmation. Button stays in its selected state (filled icon). Clicking the other thumb switches the rating.
- **No other side effects.** Data will be used later for "top prompts" surfacing — not in this slice.

## 9. Error and Timeout Handling

| Scenario | User sees |
|---|---|
| Gateway timeout (no response in 30s) | Partial output stays visible + amber pill "Response timed out — try a shorter prompt" |
| Rate limit (429 from gateway) | Toast: "AI service is busy, try again in a moment" |
| Rate limit (429 from our edge function) | Toast with specific message and cooldown timer |
| Invalid model / 500 | Toast: "Something went wrong" + partial output preserved |
| Network failure | Toast: "Network error — check your connection" + partial output preserved |
| 402 (credits exhausted) | Toast: "AI credits exhausted — contact your administrator" |

In all cases: partial output remains visible, no crash, no spinner stuck forever.

## 10. Cancel / Retry

- **Mid-stream cancel:** An `AbortController` powers a "Stop" button (square icon) that appears during streaming. On cancel, partial output stays visible. The run is still recorded (with whatever text was received).
- **After completion:** A "Run again" button replaces "Stop". Counts as a new run for rate limiting. Clears previous output and starts fresh.
- **After error:** A "Retry" button appears. Also counts as a new run.

## 11. What This Does NOT Include

- No analytics dashboard or run history page.
- No "top prompts" surfacing from thumbs data.
- No team-wide quotas (only per-user limits).
- No model picker UI — `google/gemini-2.5-pro` is hard-coded for v1.
- No "compare two models" feature.
- No run history browsing — runs are recorded but not surfaced in UI yet.
- No cost/token display to the end user.

## Files to Create/Edit

1. **Create** `supabase/functions/run-prompt/index.ts` — streaming edge function.
2. **Migration** — alter `runs` table, add columns, update RLS, add index.
3. **Create** `src/hooks/useRunPrompt.ts` — SSE streaming hook with cancel, rate-limit state.
4. **Create** `src/components/wizard/RunOutputPanel.tsx` — inline output display with markdown, thumbs, cancel/retry.
5. **Edit** `src/components/wizard/MarketingPromptPanel.tsx` — add "Try it now" button, render `RunOutputPanel` below.
6. **Edit** `src/pages/modes/Marketing.tsx` — pass prompt state down to the new panel if needed.
