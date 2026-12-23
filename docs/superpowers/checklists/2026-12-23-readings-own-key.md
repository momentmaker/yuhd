# Own-key readings: one real reading with each preset

Spec `docs/superpowers/specs/2026-12-21-yuhd-readings-3b-design.md` §8.2: "Before Part 2 ships, the maintainer makes one real reading with each preset from a checklist." This is that checklist. Run it on the built site (`wrangler dev --port 4420` in `apps/web`, then `http://localhost:4420/reading`), or on a preview deploy, with your own keys. Each reading costs what its provider charges; the cheapest model a provider lists is enough to check the path.

Record the date, the browser and the result of each row in the table at the end, then commit this file. A row that fails is fixed, or its preset is taken out of `apps/web/src/lib/reading/own-key/presets.ts` (and so out of the site's policy) before Part 2 ships.

## For every hosted preset

1. Choose the provider. The data note names it: "Your browser sends the prompt straight to <provider>. yuhd's server never sees your key or your chart."
2. Follow "Make one at <host>" and check it opens the provider's key page.
3. Paste a key. Its models are listed, the recommended ones first; choose one.
4. Write my reading. The book fills as the words arrive, marks lighting as their tags complete, and the tally counts them.
5. Let it finish: it is kept, opened, and its line says what wrote it.
6. On its last page, "Your questions", ask one question. The answer comes back with its marks and stays in the thread.
7. Write another reading and press Stop partway: "Stopped early, partway through …"; Keep it, and its line says so.
8. Paste a wrong key: the problem says the key wasn't accepted, in plain words.

## Provider by provider

| Preset | Also check |
|---|---|
| Anthropic | The recommended Opus 5.5 and Sonnet 5.5 are listed first, each with its line. A key whose organization is under zero data retention or HIPAA gets "won't take a call from a browser for this key's organization". The newer Claude 5.6 models are listed too but weren't in the prompt's evals: note how one reads. |
| OpenAI | Embedding, speech and image models are left out of the list. |
| OpenRouter | Connect OpenRouter: the sign-in opens with a $5 spending cap pre-filled and the key named "yuhd.com readings"; back on the page the key is held, the menu's choices are as you left them, and the address has no code in it. Reload the page once back: it opens as usual and asks OpenRouter nothing. Pasting a key works too. |
| DeepSeek | A reasoning model's thinking stays out of the reading. |
| Gemini | Gemini's key rules (unrestricted standard keys refused since 2026-05-28): note what an AI Studio key needs. Model IDs listed under `models/` still write. |
| Mistral | A reasoning model's thinking parts stay out of the reading; OCR and embedding models are left out of the list. |
| Groq | Whisper models are left out of the list. A provider's low default output length doesn't cut a reading short (we send no output cap). |
| xAI | `api.grok.com` answers from the browser; its preflight allows headers with `*`, which browsers don't enforce yet: note any warning in the console. |

## The servers on this computer

| Preset | Check |
|---|---|
| Ollama | Start it with `OLLAMA_ORIGINS=https://yuhd.com` (or the preview's origin) and `OLLAMA_CONTEXT_LENGTH=16384`. In Chrome, choosing Ollama asks the browser's leave to reach this computer only when you ask for its models, never on load. Write a reading and a follow-up. In Safari, the page says Safari can't reach it. |
| LM Studio | Turn on Enable CORS in its server settings, load the model with a context length of 16384 or more, start its server. Note the CORS headers it sends (Chrome's network panel). Write a reading. |

## Results

| Preset | Date | Browser | Model | Reading | Follow-up | Stop | Wrong key | Notes |
|---|---|---|---|---|---|---|---|---|
| Anthropic | | | | | | | | |
| OpenAI | | | | | | | | |
| OpenRouter | | | | | | | | |
| DeepSeek | | | | | | | | |
| Gemini | | | | | | | | |
| Mistral | | | | | | | | |
| Groq | | | | | | | | |
| xAI | | | | | | | | |
| Ollama | | | | | | | | |
| LM Studio | | | | | | | | |
