
# Slice 3: Translate/Polish Layer

You asked me to stop after each step so you can test. I will implement **Step 3a** first, then wait.

---

## Step 3a — Glossary table update + seed + Settings UI

### Database changes

1. **Add `never_translate` column** to existing `glossary` table:
   ```sql
   ALTER TABLE public.glossary ADD COLUMN never_translate boolean NOT NULL DEFAULT false;
   ```

2. **Seed 5 glossary entries** (via insert tool after migration):
   | khmer_term | english_translation | never_translate |
   |---|---|---|
   | Mednurse | Mednurse | true |
   | IV cannulation | IV cannulation | true |
   | ផែនការសិក្សា | curriculum | false |
   | វគ្គបណ្តុះបណ្តាល | training course | false |
   | គិលានុបដ្ឋាយិកា | nurse | false |

   These will be inserted into whichever team exists (queried at insert time).

### Settings Glossary UI improvements

Update `SettingsPage.tsx` glossary tab to:
- Show the `never_translate` column as a checkbox/badge in the table
- Add `never_translate` toggle to the "Add Glossary Entry" form
- Support inline editing of existing rows (edit button per row)
- Support delete (already exists)

### Files changed
- **Migration**: new SQL migration (add `never_translate` column)
- **Data insert**: seed 5 rows into glossary
- **`src/pages/SettingsPage.tsx`**: update glossary tab UI

---

## Steps 3b-3f (built after you verify 3a)

For reference, the remaining steps:

- **3b**: Edge function `translate-polish` — accepts Khmer text + glossary, wraps `never_translate` terms in `<keep>` tags, calls Lovable AI gateway for translation, returns `{ polished_en, khmer }` JSON. No external API key needed (uses LOVABLE_API_KEY).
- **3c**: Wire into Marketing wizard — onBlur translation with useRef cache, loading spinners on fields.
- **3d**: Bilingual preview — two stacked prompt sections (English / Khmer) in MarketingPromptPanel.
- **3e**: Editable English prompt panel with "Reset to auto" button.
- **3f**: 5s timeout fallback, "translation unavailable" pill.
