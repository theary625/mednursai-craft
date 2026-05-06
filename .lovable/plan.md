
# MednurseAI Studio — Implementation Plan

## Overview
Internal prompt generator for Mednurse (Cambodian nursing-education company). React + Tailwind + Supabase with bilingual Khmer/English UI, a 4-step wizard, prompt library, and team workspaces.

## Design System
- **Colors**: Soft blue primary (`#4A90D9`), white backgrounds, teal accent (`#2CBFB1`)
- **Fonts**: Noto Sans Khmer (Khmer text), Inter (English text)
- **Style**: Clean, minimalist, mobile-first
- **Default UI language**: Khmer with toggle to English

## Database (Supabase)

Tables to create:
- **teams** — id, name, created_at
- **user_roles** — id, user_id, role (admin/member)
- **team_members** — id, team_id, user_id, role
- **prompts** — id, mode, fields_json, output_string, created_by, team_id, tags, is_template, created_at
- **glossary** — id, team_id, khmer_term, english_translation (never auto-translated)
- **brand_presets** — id, team_id, name, voice_description, tone, style
- **runs** — id, prompt_id, user_id, model, response_text, created_at

Auth: Google SSO via Supabase Auth. RLS on all tables scoped to team membership.

## Pages and Layout

### Shell
- **Left sidebar**: Collapsible, lists 10 modes (Marketing, Ads, Long-form Writing, Email, Text-to-Image, Text-to-Video, Patient Education, Course Curriculum, Translation, Customer Support). Icons for each. Bottom links to Library and Settings.
- **Top bar**: Team workspace switcher dropdown, language toggle (KH/EN), user avatar menu (profile, logout).

### 1. Wizard Page (Main — `/`)
Four collapsible panels following the "4D Framework":

**Panel 1 — Delegation**
- Role picker (dropdown: e.g. "Marketing Specialist", "Nursing Instructor", "Content Writer")
- Experience level slider or select (Junior / Mid / Senior / Expert)
- Brand voice preset dropdown (populated from brand_presets table)

**Panel 2 — Description**
- Topic (multi-line textarea)
- Target audience (multi-line)
- Goal / objective (multi-line)
- Background context (multi-line)
- All fields accept Khmer or English input

**Panel 3 — Discernment**
- Constraints (multi-line)
- Things to avoid (multi-line)
- Medical disclaimers toggle (on/off, auto-appends compliance text)
- Additional compliance flags (checkboxes)

**Panel 4 — Diligence**
- Output format (select: paragraph, bullet list, table, script, social post, etc.)
- Length (select: short/medium/long/custom word count)
- Tone (select: professional, friendly, academic, conversational)
- Target language (select: Khmer / English / Bilingual)
- CTA text (text input)

**Generated Prompt Panel** (sticky bottom)
- Live-updates as fields change
- Shows final prompt in English
- Khmer translation underneath
- Action buttons: Copy, Open in ChatGPT, Open in Claude, Copy for Midjourney, Copy for Veo, Try it now, Save to Library

### 2. Library Page (`/library`)
- Grid/list view of saved prompts and team templates
- Filters: mode, tags, author
- Search bar
- Click a card to load it back into the wizard
- Badge for "Template" vs personal prompt

### 3. Settings Page (`/settings`)
- **Brand Voice Presets**: CRUD editor for presets (name, description, tone, style)
- **Glossary**: Table with Khmer term and English translation columns, add/edit/delete rows
- **Team Members**: List with roles, invite by email
- **API Keys**: Field for OpenAI key (stored as Supabase secret for edge function)

## AI Integration
- "Try it now" button calls a Supabase edge function that forwards the generated prompt to the Lovable AI Gateway
- Response displayed in a modal with the AI output
- Run logged to the `runs` table

## Key Behaviors
- Prompt string assembles in real-time from all 4D fields using a template engine
- Khmer translation of the prompt uses the glossary for medical terms (no auto-translate for glossary entries)
- "Open in ChatGPT" / "Open in Claude" constructs a URL with the prompt pre-filled
- "Copy for Midjourney" / "Copy for Veo" reformats the prompt for image/video generation syntax
- Mobile: sidebar becomes a bottom sheet or hamburger menu; wizard panels stack vertically

## Technical Details
- Supabase Auth with Google SSO provider
- Edge function for AI calls (Lovable AI Gateway)
- RLS policies scoped by team_id
- Noto Sans Khmer loaded via Google Fonts
- i18n: simple context-based language switcher (KH/EN) for UI labels
