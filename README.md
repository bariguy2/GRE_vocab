# GRE Pocket

Private, iPhone-focused Korean/English vocabulary app. Open `/study.html`.

- Start with an empty bank. Enter any English word or phrase with optional context.
- Preview Korean/English definitions, an example with translation, synonyms, antonyms, and word origins before saving.
- Add synonyms as independent entries; existing words open without duplication.
- Browse alphabetically, edit entries, and study with spaced repetition.
- Saved entries and review progress work offline; generation requires internet and the server OpenAI API key.
- JSON backup/import preserves existing entries and review history.

## Development

Node 22.13+ and pnpm 11.25.0. Run `pnpm install`, then `pnpm dev`.
Use the Settings sign-in link for the starter's local mock identity.
Set `OPENAI_API_KEY` in ignored `.env.local`; production uses a Sites runtime secret.
Run `node --test tests/*.test.mjs`, `pnpm exec tsc --noEmit`, and `pnpm build`.

## Data and hosting

The bank uses the unchanged `gre-pocket-bank-v1` localStorage key. Legacy entries
and version-1 backups remain compatible, including their notes and scheduling.
Legacy metadata is retained internally; no external material is fetched or linked.
The retired `/api/vocabulary` route returns a local 410 message for stale app tabs.
Only the OpenAI API credential is required. There is no class login dependency.

Data belongs to this browser/device. Export backups regularly; clearing browser
storage removes cards and review history. The hosting project ID is in
`.openai/hosting.json`; preserve its owner-private audience.

Batch entry accepts commas, semicolons, or new lines (up to 20 new words per batch). Existing and repeated words are skipped before generation and again on saving. Completed previews survive request errors. Save all previews together or select individual entries. Each generated entry includes a separate How to remember section; old entries remain valid and can fill missing memory tips using the bank's enrichment action.

Generation runs up to three words concurrently (including enrichment). Results are cached only in browser-session memory for 30 minutes, keyed by word and context, with a 64-entry limit. Failed requests are never retained. Output instructions keep every section concise; first-time latency still depends on the AI service and network.
