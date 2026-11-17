# GRE_vocab — GRE Pocket

Vocabulary app purely for GRE self-studying.


Private, iPhone-focused Korean/English vocabulary app. Launch `/study.html`.

- Empty initial bank; generated previews are saved only by explicit user action.
- Enter a TCSE/RCCR question ID, select source vocabulary, and save for offline study.
- Optional AI enrichment supplies English definitions, examples, antonyms and roots.
- Source table synonyms preserved verbatim; AI-generated details clearly labeled.
- Editable cards, local study history, three-grade spaced repetition, JSON backup/merge.
- Service worker caches app assets for offline review; AI needs internet.

## Development

Node 22.13+ and pnpm 11.25.0. Run `pnpm install`, then `pnpm dev`.
Use the Settings sign-in link for the starter's local mock identity.
Set OPENAI_API_KEY in ignored `.env.local`. Production requires the same variable
as a **secret** in Sites runtime settings; local env files are never deployed.
Set PORTAL_PASSWORD as a separate server secret for the authorized weekday advanced
class. The server performs the normal portal login and follows the access link from
the current class page. Neither the password nor upstream cookies reach the client.
Run `node --test tests/*.test.mjs`, `pnpm exec tsc --noEmit`, and `pnpm build`.

## Known integration limits

Question lookup uses your authorized portal access and fetches only the requested
question. Sessions stay in server memory for up to ten minutes and renew once on
an expired access response. Expired class access or a changed password requires
updating the server secret. The app does not bypass the school's access checks.
Source-only saving works without an OpenAI key; AI enrichment requires its separate
server secret and is labeled as pending on cards saved directly from the source.
No PDFs or school explanation corpus are uploaded with this app.

Data belongs to this browser/device. Export backups regularly; clearing browser
storage removes cards and review history. iPhone Safari testing is still required.

The hosting project ID is in `.openai/hosting.json`. Keep its owner-private audience.
