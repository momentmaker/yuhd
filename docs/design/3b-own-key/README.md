# Own-key mockups (phase 3b Part 2, plan 2a Task 1)

Status: **approved by the maintainer on 2026-12-23**, with the eleven decisions below as drawn. Plan 2b builds the own-key path on `/reading` from these mockups.

## How to open

Serve `docs/design/` (for example `python3 -m http.server 4420` in it) and open `3b-own-key/own-key.html`: it reads the approved page's stylesheet and data from `../3b-reading/`, so the path sits in that world by construction. These query strings show each state (add `&still` to freeze motion):

| State | Query |
|---|---|
| The menu's foot: "Take it to a chat" leads, your own key folded to its providers | none, or `?state=menu` |
| A provider chosen: the data note names it; the key, Remember, the model | `?state=pick` |
| A key pasted and its models listed: Write my reading takes the Ember; Remember ticked, with its warning | `?state=remember` |
| The models this key can use, the recommended first | `?state=models` |
| OpenRouter: Connect, with no key to copy and a pre-filled $5 cap | `?state=openrouter` |
| A server on this computer: Ollama's start line and the browser's rules | `?state=local` |
| A later visit with a key held or remembered: your key leads, the chat path quiet | `?state=held` |
| The book filling: words as they arrive, marks lighting as their tags complete, Stop | `?state=writing` |
| Stopped early: keep it as it is, or write it again | `?state=stopped` |
| A reading stopped early, kept and marked so | `?state=stoppedkept` |
| A stream that broke after it began: the words kept, the reason said | `?state=broke` |
| Every problem in its plain words, where it shows | `?state=problems` |
| Follow-ups: the last page, "Your questions" | `?state=thread` |

Resize under 860 px for the phone layout. The reading that streams in is the real Opus 5.5 eval reading the approved comps use ("The Deer Who Builds a House", the synthetic Tokyo test chart). The two follow-up answers on `?state=thread` are samples written for these mockups. Providers, models and the problems' words are the real ones in `apps/web/src/lib/reading/own-key/`.

## Decisions (approved)

1. **Your own key is the second section** of the menu's foot, under "Take it to a chat", folded to its providers' names until one is chosen: eight hosted providers, then "On this computer: Ollama, LM Studio". Providers are words, the chosen one underlined in Arc Light, as the voices are. (Chosen by the maintainer, 2026-12-23.)
2. **The data note names the chosen provider**: "Your browser sends the prompt straight to Anthropic. yuhd's server never sees your key or your chart." For a server on this computer: "...straight to Ollama, on this computer. Nothing leaves it."
3. **The key** is a line field, masked, with "Make one at platform.claude.com" beside it. Under it, **Remember on this device**; ticked, its warning: "Kept in this browser until you forget it. Anyone using this browser can use it, and any script running on this site could read it; the only script yuhd.com doesn't serve itself is its own page counter, Umami."
4. **The model** is the chosen name; opened, the list the provider gave: "Recommended" (Claude Opus 5.5, "the model these readings were tuned on"; Claude Sonnet 5.5), then "Everything else this key can use", by name. Before a key, it reads "Paste a key to see its models".
5. **The one Ember follows the likeliest action.** While no key is in, Copy prompt keeps it. Once a pasted key has listed its models, Write my reading takes it and Copy prompt turns quiet, as Keep it does after a paste; the section stays where it is while the visitor fills it in. On a later visit with a key held or remembered, the section leads the foot as "Write it with your key" (the provider and model in a line, "change", the data note, Write my reading, "Your key is held for this visit only. Forget it"), and the chat path follows, quiet. (Chosen by the maintainer, 2026-12-23.)
6. **Connect OpenRouter** is a quiet button with its line: "Sign in there and come back with a key: nothing to copy. It starts with a $5 spending cap, which you can change on OpenRouter's page." Pasting an OpenRouter key stays possible under it.
7. **A server on this computer** shows its start line before the visitor tries (Ollama: `OLLAMA_ORIGINS=https://yuhd.com` and `OLLAMA_CONTEXT_LENGTH=16384` set), the browser's own rule ("Your browser may ask to let this site reach apps on this computer: allow it"), and that Safari can't reach them at all.
8. **The book fills as the reading is written.** It opens at once: the title, then "Being written by Claude Opus 5.5, with your Anthropic key." with a breathing point before it; the newest page's words arrive with a **writing point** at their end, a small Arc Light point that breathes; each mark lights as its tag completes, and a half-written tag shows nothing until it closes. The contents list the pages asked for, those not yet begun dimmed, so the visitor sees the book's shape filling. The foot holds the tally ("185 words · 18 marks · all in your chart", a tag not in the chart in the error tone) and **Stop**; on a phone the foot stays at the screen's bottom while writing. (Chosen by the maintainer, 2026-12-23.)
9. **Stopped early**: "Stopped early, partway through your gifts. Keep it as it is, or write it again." Keep it is the Ember. Kept, the reading's line says so: "...kept December 23, 2026. Stopped early: it ends partway through your gifts."
10. **A problem** shows in the error tone under the button that asked, in the words of `problems.ts`, with what it names marked: the key field's line for a rejected key, the model list opened for a model the key can't use. A key whose organization refuses browsers hands the Ember back to Copy prompt. A stream that breaks after it began keeps its words: the problem at the foot, "Write it again" (Ember) and "Keep what came".
11. **Follow-ups are the book's last page**, "Your questions", after "Then and now", listed in the contents: "Ask what the reading left open. Each answer is checked against the chart this reading was written for." Each question in italic under "You asked, <date>", each answer as reading prose with its marks; then "Ask about this reading", a box, Ask (the Ember on this page), and the line "Asked with your Anthropic key, Claude Opus 5.5, with the prompt, the reading and these questions so far." It prints in the keepsake after the reading. (Chosen by the maintainer, 2026-12-23.)

## Notes for plan 2b

- Port the behavior and the words, never the DOM building: the build draws the Markdown reader's tree as the page grows, and checks complete tags as they arrive (spec §7).
- The local servers' words settle the review's wording minor: "Safari can't reach them at all" replaces "Safari never does" in `problems.ts`.
- A model's line on the recommended ones ("the model these readings were tuned on") belongs with the presets, not the provider's list.
- The writing point and the breathing sub point stop under reduced motion.
