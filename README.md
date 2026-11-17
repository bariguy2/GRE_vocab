# GRE_vocab — GRE Pocket

Vocabulary app purely for GRE self-studying.


Private, iPhone-focused Korean/English vocabulary app. Launch `/study.html`.

- Empty initial bank; generated previews are saved only by explicit user action.
- Manual word generation and question-linked, tab/pipe-separated vocabulary import.
- Source table synonyms preserved verbatim; AI-generated details clearly labeled.
- Editable cards, local study history, three-grade spaced repetition, JSON backup/merge.
- Service worker caches app assets for offline review; AI needs internet.

## Development

Node 22.13+ and pnpm 11.25.0. Run `pnpm install`, then `pnpm dev`.
Use the Settings sign-in link for the starter's local mock identity.
Set OPENAI_API_KEY in ignored `.env.local`. Production requires the same variable
as a **secret** in Sites runtime settings; local env files are never deployed.
Run `node --test tests/core.test.mjs`, `pnpm exec tsc --noEmit`, and `pnpm build`.

## Known integration limits

The school website returns an access-denied response for its search index without
student authorization. This app links to the explanation and accepts pasted table
rows; automatic website import is not enabled. It does not bypass the access gate.
No PDFs or school explanation corpus are uploaded with this app.

Data belongs to this browser/device. Export backups regularly; clearing browser
storage removes cards and review history. iPhone Safari testing is still required.

The hosting project ID is in `.openai/hosting.json`. Keep its owner-private audience.
