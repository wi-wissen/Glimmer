# Playtest dialogue catalogue

The catalogue covers the isolated adventure based on [the P5.2 playtest](https://github.com/mcguenther/Glimmer/tree/50b7f49) and the separate speaker examples. The preview game and Workbench can read the same catalogue without opening a browser or reproducing gameplay rules.

```js
import { loadFixture } from '../tools/playtest-p1/loadFixture.js';

const { fixture: { dialogue } } = loadFixture();
const speech = dialogue.lines['epilogue.voice-stay'];
```

- `dialogue.lines` is a read-only index by stable line ID. IDs already used by the mission pack are preserved. Preview IDs use `adventure.` or retain the stable `stillgrund.opening.` IDs from the Stillgrund editorial draft.
- Each record has `id`, a cast ID in `speaker`, `text.en` and `text.de`, and the authoring locations in `source.en` and `source.de`. Text carries any named placeholders such as `{item}`, which are listed in `parameters`.
- `triggers` lists the playback bindings, each with a named `event` and its source. Some records have several triggers, such as a room introduction and a repeated inspection. A trigger describes a possible use of a line. To establish the actual order for a playthrough, use the game's actions.
- `voice` lists the languages with matching recorded words. The preview uses the new source as unvoiced text when a local edit changes a recording's words. The [published mission checks](../tests/content/missions.test.js) still require matching recordings.
- `dialogue.refs` gives the effective IDs for preview components. `resolveDialogue(lines, id, lang, values)` in [the engine](../src/engine/dialogue.js) returns the localized playback value.
- The arrival and lower-corridor opening are authored in [arrival.json](../tools/playtest-p1/arrival.json). Both languages use the same IDs and only the player’s selected numbered reply appears in a run. Their line texts are editable in the reader and have no recordings.
- The lower deck and the upper corridor are authored in [lowerDeck.json](../tools/playtest-p1/lowerDeck.json), the garden, the Observation Deck, the Workshop and the ending in [upperDeck.json](../tools/playtest-p1/upperDeck.json). Both are joined at loading: `events` hold the lines of a scene in order with the items they hand over, `reactions` and `inspect` the single replies, and `conversations` the optional talks. There a reply with `when`, and an opening line in `prompts`, need a fact from [objective.js](../tools/playtest-p1/objective.js), so that nobody can mention what the player has not seen yet. A scene event plays once per run and is saved line by line. `interludes` name what happens before a line, such as song and reply. These lines have no recordings, except `epilogue.voice-stay` of the published mission. The other English text is a placeholder or a proposal until the German wording is final.
- The conversation in which Pip sums up and gives hints is authored in [pipTalk.json](../tools/playtest-p1/pipTalk.json). `recaps` names the line for the last success by its scene event, and `stages` lists the open problems in the order in which Pip names them, each with its sentence, the player's question (`ask`, left out where the problem is always the only one) and three tips. When a stage applies is decided in [pipTalk.js](../tools/playtest-p1/pipTalk.js). [Its test](../tests/engine/pipTalk.test.js) walks through every reachable state and fails if a tip does not fit or does not help. These lines wait for the recording session in issue #55. [guidance.json](../tools/playtest-p1/guidance.json) holds only the tips inside the two puzzles.
- Pip's remarks on failed combinations and the answers of figures to a shown item are authored in [reactions.json](../tools/playtest-p1/reactions.json). [Item reactions](ITEM-REACTIONS.md) explains its rules and lists the lines still waiting for their items.
- `dialogue.examples` contains the scene conversations authored in [dialogues.json](../tools/playtest-p1/dialogues.json). The graph uses catalogue IDs for spoken lines, player choices and farewells. A mission line keeps its existing ID and text source when a scene example reuses it.

Authoring locations use a repository-relative path followed by a JSON Pointer. Triggers in Vue components identify their owning member or component. Room selections and explicit fixture overrides establish which lines are active in the adventure. The original dark-corner response is superseded by Pip's story line in this preview. The linear mission retains the original response.

Mission lines live in `public/missions/<mission>/text/<room>.json` or `story.json`, with German and English side by side in one entry. Edit the indicated source and reload the catalogue through `loadFixture()`. The local preview reloads when watched dialogue sources change. Menu controls, objective captions and status labels are outside the catalogue. Character-attributed help, case feedback and named search hints are included even when they are displayed as text only.

Run `npm test -- tests/content/dialogueCatalogue.test.js` to check the dialogue records, both languages, source locations, stable references, repeated triggers, parameter rendering, edited text, recording compatibility and source diagnostics.
