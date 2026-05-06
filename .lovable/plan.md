
# Slice 7: Text-to-Image Mode — Plan

## 1. 4D Mapping for Image Mode

Your proposed mapping is solid. One refinement: move **Quality/render hints** from Diligence into Delegation alongside Visual Style, since "photorealistic vs watercolor vs vector" is really part of the creative persona/style choice, not an output spec.

| Panel | Image-mode interpretation | Helper text |
|-------|--------------------------|-------------|
| **Delegation** | Visual style + render quality — who is the "artist"? | "Choose the visual style and rendering approach" |
| **Description** | Subject + scene + composition + mood | "Describe what the image shows" |
| **Discernment** | Negative prompt + exclusions | "What to avoid in the generated image" |
| **Diligence** | Aspect ratio, lighting, color palette, target tool | "Output specifications and tool settings" |

I agree the panel labels stay as Delegation/Description/Discernment/Diligence. The helper text below each title shifts meaning per mode — this is already the pattern used in Marketing and Long-form.

## 2. Field Schema

```typescript
export interface TextToImageFields {
  // Delegation (Panel 1)
  visualStyle: string;          // dropdown
  customStyle: string;          // free-text, shown only when visualStyle === 'Other'
  quality: string;              // dropdown: photorealistic, illustration, vector, etc.

  // Description (Panel 2)
  subject: string;              // required, translatable
  scene: string;                // translatable
  composition: string;          // dropdown
  mood: string;                 // dropdown
  details: string;              // free-text, translatable — extra descriptors

  // Discernment (Panel 3)
  negativePrompt: string;       // free-text, translatable
  commonExclusions: string[];   // checkbox multi-select

  // Diligence (Panel 4)
  aspectRatio: string;          // dropdown
  lighting: string;             // dropdown
  colorPalette: string;         // dropdown (preset) or custom
  customColorPalette: string;   // free-text, shown when colorPalette === 'Custom'
  targetTool: string;           // dropdown
}
```

**Defaults:**

```typescript
export const defaultTextToImageFields: TextToImageFields = {
  visualStyle: 'Editorial photography',
  customStyle: '',
  quality: 'Photorealistic',
  subject: '',
  scene: '',
  composition: 'Medium shot',
  mood: '',
  details: '',
  negativePrompt: '',
  commonExclusions: [],
  aspectRatio: '16:9 (thumbnail/hero)',
  lighting: 'Natural',
  colorPalette: 'No constraint',
  customColorPalette: '',
  targetTool: 'Generic',
};
```

**Constant arrays:**

| Constant | Values |
|----------|--------|
| `VISUAL_STYLES` (8+Other) | Editorial photography, Children's book illustration, Medical infographic, 3D render, Flat design, Anime/manga, Vintage/retro, Cinematic, Other |
| `QUALITY_TYPES` (5) | Photorealistic, Illustration, Vector, Watercolor, Digital painting |
| `COMPOSITIONS` (7) | Close-up, Medium shot, Wide shot, Overhead/bird's eye, Low angle, Profile/side, Full body |
| `MOODS` (8) | Warm & inviting, Clinical & clean, Dramatic, Peaceful, Energetic, Solemn, Hopeful, Playful |
| `COMMON_EXCLUSIONS` (6) | Text/watermarks, Blurry/low quality, Extra limbs/fingers, Distorted faces, NSFW content, Brand logos |
| `ASPECT_RATIOS` (5) | 1:1 (Instagram square), 9:16 (Reel/Story), 16:9 (thumbnail/hero), 4:5 (IG portrait), 3:2 (photography) |
| `LIGHTING_OPTIONS` (7) | Natural, Golden hour, Studio, Dramatic, Soft/diffused, Backlit, Neon/glow |
| `COLOR_PALETTES` (7+Custom) | No constraint, Mednurse brand (blue/white), Warm earth tones, Cool clinical, Pastel, Monochrome, High contrast, Custom |
| `TARGET_TOOLS` (5) | Generic, Midjourney, Ideogram, DALL-E, Flux |

## 3. Target Tool — Output Formatting

**Recommendation: Option C** — single natural-language prompt + tool-specific suffix.

Justification:
- The core prompt is always natural language — all tools accept it
- Tool suffixes are short, predictable, and easy to maintain
- Users switching tools don't get a completely different prompt
- Extension cost is trivial: add a new `case` for a new tool

Suffix logic:

| Tool | Suffix |
|------|--------|
| Generic | (none) |
| Midjourney | `--ar {ratio} --v 6.1 --no {negativePrompt}` (only `--no` if negative prompt exists) |
| Ideogram | `Aspect ratio: {ratio}` as a separate line |
| DALL-E | (none — DALL-E uses natural language; aspect ratio embedded in prompt) |
| Flux | `--ar {ratio}` |

The aspect ratio values will be mapped to tool-native format (e.g., `16:9` stays as-is for Midjourney, becomes `16:9` for Flux).

## 4. Translate-Polish Reuse

Confirmed: same `useTranslatePolish` hook on these translatable fields:
- `subject` (onBlur)
- `scene` (onBlur)
- `details` (onBlur)
- `negativePrompt` (onBlur)

That's 4 translatable fields (fewer than text modes — image prompts are shorter).

Dropdowns (visualStyle, composition, mood, lighting, etc.) do NOT trigger translation.

Bilingual preview: user sees their Khmer input on the left + final English image prompt on the right. Same pattern as Marketing and Long-form.

## 5. Output Assembly Template

Image prompts use comma-separated descriptors, not paragraphs. Proposed template:

```
{quality} {visualStyle}, {subject} in {scene}, {composition}, {lighting} lighting, {mood}, {colorPalette}, {details}

{negativePrompt ? 'Negative prompt: ' + negativePrompt + ', ' + commonExclusions.join(', ') : commonExclusions.length > 0 ? 'Negative prompt: ' + commonExclusions.join(', ') : ''}

{toolSpecificSuffix}
```

Rules:
- Empty fields are silently skipped (no trailing commas or blanks)
- `customStyle` replaces `visualStyle` when `visualStyle === 'Other'`
- `customColorPalette` replaces `colorPalette` when `colorPalette === 'Custom'`
- `colorPalette === 'No constraint'` is omitted
- Negative prompt line only appears if there's content
- Tool suffix on its own line

Example output (Midjourney):
```
Photorealistic editorial photography, a Cambodian nurse demonstrating IV cannulation technique in a bright modern hospital training lab, medium shot, natural lighting, warm & inviting, Mednurse brand blue/white

Negative prompt: text/watermarks, blurry/low quality, distorted faces

--ar 16:9 --v 6.1 --no text, watermarks, blurry, low quality, distorted faces
```

This rhythm is correct for image tools. Paragraphs would hurt prompt quality.

## 6. Try It Now — Image Generation

**Good news: the Lovable AI Gateway does support image generation.** Available models:
- `google/gemini-2.5-flash-image` (fast, good quality)
- `google/gemini-3-pro-image-preview` (highest quality, slower)
- `google/gemini-3.1-flash-image-preview` (fast with pro-level quality)

**Recommendation: Option (d) — actually generate a preview image in-app.**

Plan:
- Add a new edge function `/generate-image` (separate from `/run-prompt` since it's not SSE streaming — it returns a single image)
- Uses `google/gemini-3.1-flash-image-preview` model with `modalities: ["image", "text"]`
- The assembled prompt is sent as the user message
- Response contains a base64 image which is displayed inline in the RunOutputPanel
- The image is NOT stored permanently (no storage bucket needed) — it's a preview only
- Same rate limits as `/run-prompt` (5/min, 30/day), same `runs` table logging with `mode='text-to-image'`
- The `response_text` in the `runs` table stores `[image generated]` (not the base64)
- RunOutputPanel detects `mode='text-to-image'` and renders an `<img>` tag instead of markdown
- User can right-click to save the preview image, or click a "Download" button

Fallback: if the image generation fails or returns no image, show the text prompt with a "Copy prompt" button and tool-specific paste instructions (original option b).

This is a genuine differentiator — users get instant visual feedback without leaving the app.

## 7. Reference Image Upload

**Recommendation: Punt to slice 7.5.** Reasons:
- Adds storage bucket setup, file upload UI, vision model integration — significant scope
- The field-driven flow is complete and useful on its own
- Reference-image-to-prompt is a power feature that benefits from user feedback on the base flow first

Slice 7.5 scope (later): upload reference image → send to vision model → auto-populate subject/scene/style fields from the description.

## 8. Library and Templates Integration

The existing `prompts` and `templates` tables are mode-agnostic — `fields_json` is JSONB, `mode` is text. No schema changes needed.

Library page already handles mode-aware routing and badges. Will add:
- `text-to-image` mode to the hardcoded mode filter dropdown (alongside `marketing` and `long-form-writing`)
- A distinct badge color for image mode (e.g., `bg-emerald-500/10 text-emerald-500` — green for visual/creative)
- Route: clicking an image template opens `/modes/text-to-image`

**5 seeded templates:**

| Title | Aspect | Style | Target |
|-------|--------|-------|--------|
| Course Thumbnail — IV Cannulation Training (16:9) | 16:9 | Editorial photography | Generic |
| Instagram Square — Nursing Quote Graphic (1:1) | 1:1 | Flat design | Generic |
| Reel Cover — Clinical Tip Teaser (9:16) | 9:16 | Cinematic | Generic |
| Hero Image — Mednurse Landing Page (16:9) | 16:9 | 3D render | Generic |
| Educational Illustration — Patient Care Scene (4:5) | 4:5 | Children's book illustration | Generic |

Each seed will have all required fields populated with realistic Mednurse content.

## 9. UI Considerations

**Generated Prompt panel changes for image mode:**
- Show an aspect-ratio preview box (CSS-only, no actual image) above the prompt text — a bordered rectangle at the correct ratio with a subtle grid/placeholder pattern and the aspect ratio label centered
- Below the preview box: the assembled prompt in a monospace text area (shorter than text-mode — reduce min-height)
- Tool-specific helper line: "Paste into Midjourney with `/imagine`" or "Paste into Ideogram's text input" — contextual based on `targetTool`
- "Try it now" button generates an actual image preview (per section 6) — the preview box fills with the generated image
- "Download" button appears after generation

**Panel height:** Image prompts are typically 50-150 words vs 200-500 for text modes. Reduce the prompt textarea `min-h` from `120px` to `80px`.

## 10. What This Does NOT Include

- No reference-image upload or vision-model-based prompt extraction (slice 7.5)
- No per-tool API key management (users paste prompts into their own tool accounts)
- No image history viewer or gallery
- No image editing/inpainting
- No batch image generation
- No Midjourney bot integration (just prompt text)
- No changes to Marketing or Long-form Writing modes
- No changes to auth, translate-polish edge function, or existing run-prompt edge function

## Technical Implementation Steps

1. Create `src/lib/promptTemplates/textToImage.ts` — types, constants, defaults, `assembleTextToImagePrompt()`
2. Create edge function `supabase/functions/generate-image/index.ts` — calls AI gateway with image modality, same rate limiting pattern
3. Create `src/hooks/useGenerateImage.ts` — hook for image generation (non-streaming, returns base64)
4. Create `src/components/wizard/TextToImageWizard.tsx` — 4-panel wizard with image-specific fields
5. Create `src/components/wizard/TextToImagePromptPanel.tsx` — prompt preview with aspect-ratio box, tool helper, image preview
6. Create `src/pages/modes/TextToImage.tsx` — page component
7. Wire route `/modes/text-to-image` in App.tsx, sidebar active state, mode change handler
8. Update LibraryPage: add `text-to-image` to mode filter, emerald badge, route handling
9. Seed 5 image templates into the `templates` table
10. Write unit tests for `assembleTextToImagePrompt` (empty fields, full fields, tool-specific suffixes)
