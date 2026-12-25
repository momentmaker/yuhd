# yuhd v1.1: where you belong

Draft for the maintainer's review, 2026-12-25. The direction was agreed in conversation the same day: the question comes first and the map is the answer. Builds on the overview (`2026-12-17-yuhd-v1-overview-design.md` §3, §4.3) and the readings spec (`2026-12-21-yuhd-readings-3b-design.md`).

## 1. What this is

At the moment you were born, each planet was rising somewhere on Earth, setting somewhere else, at its highest somewhere and at its lowest somewhere. Those places form lines. Astrologers call a map of them astrocartography, and read it for where in the world a chart comes alive.

yuhd adds it as one more question a reading can answer, "Where you belong". It isn't in the site's navigation and has no page of its own. A visitor meets it by choosing the question, or by asking one of their own about a place.

**Success looks like this:** someone wondering about a city sees their own birth sky from there, learns what each tradition can and can't say about it, and can check every line.

## 2. What the visitor sees

1. **The question on the menu.** "Where you belong: where on Earth does your chart come alive?" It sits after Purpose and counts as one of the three.
2. **Or their own question.** When the question they type is about a place ("should I move to Lisbon?"), one quiet line appears under the box: "This sounds like a question about a place. Add the map of your birth sky?" Pressing it chooses the menu question. It is never added by itself. The check is a short word list (move, live, city, country, abroad, relocate and so on) and runs on the device. It has to happen here because a copied prompt can't come back to yuhd for more.
3. **The sentence.** Choosing the question opens one sentence in the birth form's style: "I live in ___, and I wonder about ___." Both blanks are optional. The second takes up to three places.
4. **The globe, right away.** The menu's "What it will read" shows the globe with the visitor's lines and the plain facts, before any AI is involved. Someone who never asks for a reading still gets the map.
5. **The page in the reading.** The globe is this page's figure. Tapping a claim lights its line; tapping a place turns the sky (§7).

If a question about a place comes up later, on a kept reading's "Your questions" page, one line says that a new reading with "Where you belong" can read the map.

**Left out for under 16.** In child mode a parent would be asking where a family should live, and a child's chart shouldn't carry that. The question isn't on that menu.

## 3. What is computed

For the birth moment, for the seven bodies yuhd draws (Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn):

- **The overhead point:** the one spot on Earth the body stood straight above.
- **Four lines:** where it was at its highest, at its lowest, rising and setting.

For each place in the sentence, and the birthplace:

- the distance to each line, and to the nearest of the seven strong lines (§4);
- the Jyotish rising sign there;
- the compass direction from the birthplace.

**Conventions, stated with the map:** each body's true place in the sky is used, not only its zodiac degree; seen from the Earth's center, as in every chart here; without the air's bending of light. That bending would move rising and setting lines by about 60 km, and standing on the surface would move the Moon's by up to about 115 km the other way.

## 4. Where you're best suited: best for what

A single "best city" score would be made up, so there isn't one. Jyotish has an old rule that answers a better question. The Brihat Parashara Hora Shastra (3.35) gives each planet one direction in the sky where it is strongest (*dig bala*, directional strength):

| Body | Strongest when | The map says "for…" |
|---|---|---|
| Sun | highest | being seen, standing |
| Mars | highest | drive, building |
| Jupiter | rising | teaching, faith, growth |
| Mercury | rising | words, study, trade |
| Moon | lowest | home, feeling settled |
| Venus | lowest | love, art, ease |
| Saturn | setting | long work, discipline |

So each person has **seven strong lines**, and the answer is always "best for what". The chart decides which comes first:

1. **Your ruling planet's line:** the lord of the Jyotish ascendant, which is always one of the seven.
2. **This chapter's line:** the lord of the current maha dasha, unless it is Rahu or Ketu, which have no line.
3. **The other five**, in the table's order.

Each line lists the largest cities close to it. A line that crosses mostly ocean says so and names the nearest large city with its distance.

**When two traditions agree.** A city close to a strong line that also lies in the visitor's BaZi direction (§6) is marked: two traditions point the same way. That is the only ranking.

**"Close" means within 200 km.** The usual rule in astrocartography is up to 700 miles (1,127 km) from any line. Measured on 41 births and the 500 largest cities in our place data:

| Rule | Share of large cities that count as "near a line" |
|---|---|
| Any of the 28 lines, 1,127 km | 88% |
| Any of the 28 lines, 200 km | 28% |
| **The seven strong lines, 200 km** | **8%** |

A rule that takes in almost everywhere says almost nothing. Ours takes in about one large city in twelve, and the page says that number, so a visitor can judge a coincidence for themselves.

**What is ours, said plainly on the page:** the rule is classical, about where planets stand in a birth chart. Using it to compare places is a modern step, and drawing it on a globe is our combination.

**The other 21 lines** are for people who know astrocartography. "Show every line" draws them, thin and named. Readings never use them, because none of the three traditions says what they mean.

## 5. How sure the lines are

The Earth turns 1° every 4 minutes, so a wrong birth time slides every line east or west.

| Birth time | What is drawn |
|---|---|
| Exact | Lines as wide as a time rounded to five minutes allows: about 70 km each way at the equator |
| Within 15 minutes | Bands, about 420 km each way at the equator |
| Within an hour or more, a part of the day, or unknown | No lines, and the page says why |

The rule the charts already follow holds here: a fact is stated only if it is true for the whole time range. With a 15-minute range, few places can be called close, and if the ascendant could change, no line is named as the ruling planet's. With no lines, the map still shows each body's **latitude ring**, since the latitude a planet passes straight over changes by less than 1° in a day. The Moon's can change by 7°, so it is drawn as a band. BaZi's direction stays too, when the favorable element doesn't depend on the time.

## 6. What each tradition can say

- **Jyotish** has the most: the seven strong lines, and the rising sign each place would have given.
- **BaZi** has a direction. The favorable element points from the birthplace: wood east, fire south, metal west, water north. Earth is the center, so it reads as staying near where you began. The compass is tradition; choosing where to live by it is later practice, and the page says so. A place's direction is the first heading of the shortest path to it.
- **Human Design** has nothing to say about place: the chart is the same wherever you're born. The page says that in one sentence and leaves it there.

## 7. The sky from there

Tap a place and the birth moment stands still while the sky turns to how it looked from that place: other planets above the hills, a different sign rising. It uses the home page's own sky. The caption gives the facts: "Lisbon, at the moment you were born: Venus rising, the Moon already down."

Reduced motion shows the new sky without the turn.

## 8. The globe

- The Earth as it was lit at the birth moment, with day, night and the birthplace marked. Drag to turn it; it opens on the birthplace.
- Drawn on a canvas in the site's own style, with no map library. The coastlines are Natural Earth's (public domain), about 21 KB compressed, loaded only when the question is chosen.
- Everything on the globe is also in a text list beside it, for keyboards, screen readers and anyone who prefers reading.
- Borders and disputed names aren't drawn: land, water and cities only.

Comps come first, as with every surface so far, and the maintainer approves them before anything is built.

## 9. The prompt and its tags

- `ReadingRequest` gains an optional `places`: where the visitor lives, and up to three they wonder about. A prompt without the question stays byte for byte what it is today; a snapshot test holds that.
- The prompt gets one new block, "The birth sky over the Earth": the seven strong lines with the cities close to them, each place's facts, and the BaZi direction.
- New tags, each in a reading's checked set only when true for this chart and these places:

| Tag | Meaning |
|---|---|
| `sky:strong:<body>` | this body's strong line |
| `sky:near:<place>:<body>` | the place is within 200 km of that line |
| `sky:overhead:<body>` | the overhead point |
| `jy:rising-at:<place>:<sign>` | the rising sign there |
| `bz:direction:<direction>` | the favorable element's direction |

`<place>` is `born`, `home`, `one`, `two` or `three`, never a name.

**New rules in the prompt, only with this question:**

- Never tell anyone to move, stay or avoid a place. Describe what the traditions say about it, and leave the decision with them.
- Never make claims about a place's safety, politics, health, cost or people.
- If no strong line is close to a place, say so. Don't stretch a distant one.

## 10. Privacy

- Places are kept on the device with the reading, and exported in its `.yuhd` file.
- They go where the prompt goes, and the menu says so beside the sentence. On the free path the Worker passes them on and doesn't keep them.
- Page counting never sees a place or that the question was chosen.

## 11. Its name

The site calls it "Where you belong" and "the lines of your birth sky". The page explains once that astrologers call this astrocartography, a method Jim Lewis made popular from 1976.

yuhd doesn't use that word as a name for its own map. Lewis's US trademarks on "Astro\*Carto\*Graphy" have expired, but a German astrologers' association reported in June 2026 that a German mark runs until the end of 2026 and that someone has applied for a new European one on "Astrocartography". This is caution, not legal advice.

## 12. Testing

- **Against NASA data:** the overhead point of each body at the 243 reference moments, from JPL DE440, within 0.01° (about 1 km).
- **The lines:** at points along every line, the body's altitude is 0° (rising, setting) or it stands on the meridian (highest, lowest), worked out separately with Skyfield.
- **The strong lines:** a table test of the seven rules against the verse.
- **The "one in twelve" claim:** a test measures it on the place data, so the page's number can't go stale.
- **Time ranges:** no fact appears that changes within the range.
- **The word list:** questions about places are caught; "moving on from a breakup" and the like are listed as known false alarms, since the offer is only a line.
- **Readings:** the prompt's safety rules and tags are judged on a small paid eval, run only at the maintainer's word.

## 13. In what order

1. **Part 1:** the engine's lines and places, the question and its sentence, the globe, the sky from there, the prompt and tags. Ships together.
2. **Part 2: places you've lived.** Add the cities of your life with their years, and see which strong lines ran close. It looks back, so the visitor checks it against what they remember.

**Not doing:** a "best cities" score, advice to move, lines for Uranus, Neptune and Pluto, the lunar nodes, transits moving over the map, or a page in the navigation.

## 14. For the maintainer to decide

Each has a recommendation, already written into the sections above.

1. **Seven strong lines, not all 28, in readings** (§4). It keeps to what the three traditions say. The cost: people who know astrocartography will look for lines a reading doesn't mention, which is why "Show every line" exists.
2. **"Close" is 200 km** (§4). Stricter than usual, so many people will hear "no strong line is close to Lisbon". That answer is honest, and the rising sign, the direction and the sky from there still give the page something to say.
3. **Left out for under 16** (§2).
4. **A globe, not a flat map** (§8). It fits the sky and distorts nothing, but shows only half the Earth at a time; the text list covers the rest.
