/** Resolve a catalogue entry for display. Keep unsupplied placeholders visible. */
export function resolveDialogue(catalogue, id, lang, values = {}) {
  const line = catalogue && Object.hasOwn(catalogue, id) ? catalogue[id] : null;
  if (!line) return null;
  const template = line.text[lang];
  if (typeof template !== 'string') return null;
  const text = template.replace(/\{(\w+)\}/g, (placeholder, key) =>
    Object.hasOwn(values, key) ? String(values[key] ?? placeholder) : placeholder);
  return { id, speaker: line.speaker, text, voiced: line.voice.includes(lang) };
}

/** Freeze both the catalogue index and its exported records after transport. */
export function freezeDialogue(value) {
  Object.values(value).filter(child => child && typeof child === 'object').forEach(freezeDialogue);
  return Object.freeze(value);
}

/**
 * Choice dialogue: a small graph of nodes, independent of missions, Vue and the DOM.
 *
 * A dialogue is `{ speaker, start, nodes }`. A node has a `line` and either numbered
 * `choices` (`{ label, response, next }`), a `next` node that follows once the line has been
 * spoken, or nothing (an end). A line is inline text per language (`{ en, de }`) or a reference to
 * an existing mission line (`{ lineId }`); `speaker` may be set on the dialogue, a node or a response.
 * A line or response may carry a `handoverId`. Explicit `next: null` closes a terminal node.
 *
 * A chosen reply is used up unless it is marked `repeat`. A `null` destination ends the conversation.
 * The player can always leave; the caller adds that option after the remaining replies.
 * `again` is a short line (`{ en, de, speaker? }`) that greets the player when they come back to a
 * conversation that has already run, instead of repeating the line they last heard.
 */

const key = (node, index) => `${node}:${index}`;

/** The state of a conversation, fresh or continued from `saved` (see `savedDialogue`). */
export function startDialogue(dialogue, saved = null) {
  const node = Object.hasOwn(dialogue.nodes, saved?.node) ? saved.node : dialogue.start;
  const used = Array.isArray(saved?.used) ? saved.used.filter((entry) => typeof entry === 'string') : [];
  const resume = Number.isInteger(saved?.reply) ? dialogue.nodes[node]?.choices?.[saved.reply] : null;
  const reply = resume?.response?.handoverId && (resume.repeat || used.includes(key(node, saved.reply))) ? saved.reply : null;
  return { node, reply, used: [...new Set(used)] };
}

function current(dialogue, state) {
  return dialogue.nodes[state.node] ?? null;
}

/** Replies still on offer at the current node, with their original index. */
export function openChoices(dialogue, state) {
  const node = current(dialogue, state);
  if (!node || state.reply !== null) return [];
  return (node.choices ?? []).flatMap((choice, index) =>
    choice.repeat || !state.used.includes(key(state.node, index)) ? [{ index, choice }] : []);
}

/** Choose reply `index` while it is on offer. Anything else leaves the state unchanged. */
export function chooseReply(dialogue, state, index) {
  if (!openChoices(dialogue, state).some((entry) => entry.index === index)) return state;
  const choice = current(dialogue, state).choices[index];
  return { node: state.node, reply: index, used: choice.repeat ? state.used : [...state.used, key(state.node, index)] };
}

/** A selected farewell can have a spoken response before closing. */
export function closesAfterLine(dialogue, state) {
  const node = current(dialogue, state);
  return state.reply !== null ? node?.choices?.[state.reply]?.next === null : !node?.choices?.length && node?.next === null;
}

/** True when the line on screen leads on by itself once it has been spoken. */
export function continuesAfterLine(dialogue, state) {
  const node = current(dialogue, state);
  if (!node) return false;
  return state.reply !== null || Boolean(node.next && !node.choices?.length);
}

/** The spoken line is over: move to what follows. A line that waits for a reply stays. */
export function finishLine(dialogue, state) {
  const node = current(dialogue, state);
  if (!node) return state;
  if (state.reply !== null) return { ...state, node: node.choices[state.reply].next ?? state.node, reply: null };
  if (node.next && !node.choices?.length) return { ...state, node: node.next };
  return state;
}

/** The latest counterpart line with its speaker, and the reply it answers. */
export function dialogueStep(dialogue, state) {
  const node = current(dialogue, state);
  if (!node) return null;
  const reply = state.reply === null ? null : node.choices[state.reply];
  const said = reply ? reply.response : node.line;
  // A node can offer its replies without saying anything first.
  if (!said) return { reply, end: false, line: null };
  const speaker = said.speaker ?? node.speaker ?? dialogue.speaker;
  return {
    reply,
    end: !node.choices?.length && !node.next,
    handoverId: said.handoverId,
    line: { speaker, lineId: said.lineId ?? null, text: said.lineId ? null : said },
  };
}

/** Every line of the dialogue with its speaker. */
export function dialogueLines({ speaker, again, nodes }) {
  const said = Object.values(nodes).flatMap(({ speaker: own, line, choices = [] }) =>
    [line, ...choices.map(({ response }) => response)].filter(Boolean).map((entry) => ({ lineId: entry.lineId, speaker: entry.speaker ?? own ?? speaker })));
  return again ? [{ lineId: again.lineId, speaker: again.speaker ?? speaker }, ...said] : said;
}

/**
 * The short greeting for a conversation addressed again: the step to show before the remaining replies,
 * or null on a first visit, without a greeting, or when lines are still due to follow on by themselves.
 */
export function greetingStep(dialogue, saved) {
  if (!saved || !dialogue.again) return null;
  const state = startDialogue(dialogue, saved);
  if (!dialogue.nodes[state.node] || continuesAfterLine(dialogue, state) || closesAfterLine(dialogue, state)) return null;
  const speaker = dialogue.again.speaker ?? dialogue.speaker;
  return { reply: null, end: false, greeting: true, line: { speaker, lineId: dialogue.again.lineId ?? null, text: dialogue.again.lineId ? null : dialogue.again } };
}

/** What to remember between visits: where the conversation stands and which replies are used up. */
export function savedDialogue(dialogue, state) {
  if (state.reply !== null && dialogueStep(dialogue, state)?.handoverId) {
    // Keep an interrupted handover answer pending until its item grant can commit.
    return { node: state.node, used: [...state.used], reply: state.reply };
  }
  // A chosen reply already counts: the next visit continues after its response.
  return { node: state.reply !== null ? finishLine(dialogue, state).node : state.node, used: [...state.used] };
}

/**
 * Check a dialogue against the speakers and lines that exist. Returns a list of problems.
 * `lineSpeaker(lineId)` gives the speaker of an existing line or null when it is missing.
 */
export function checkDialogue(dialogue, { speakers, langs, lineSpeaker }) {
  const problems = [];
  const ids = Object.keys(dialogue.nodes ?? {});
  if (!dialogue.nodes?.[dialogue.start]) problems.push(`missing start ${dialogue.start}`);
  for (const lang of langs) if (!dialogue.farewell?.[lang]?.trim()) problems.push(`missing ${lang} farewell`);
  if (!dialogue.again) problems.push('missing again greeting');
  const checkLine = (where, line, speaker) => {
    if (!line) { problems.push(`${where}: missing line`); return; }
    const who = line.speaker ?? speaker;
    if (!speakers.includes(who)) problems.push(`${where}: unknown speaker ${who}`);
    if (line.lineId) {
      const actual = lineSpeaker(line.lineId);
      if (!actual) problems.push(`${where}: missing line ${line.lineId}`);
      else if (actual !== who) problems.push(`${where}: ${line.lineId} is spoken by ${actual}, not ${who}`);
    } else {
      for (const lang of langs) if (!line[lang]?.trim()) problems.push(`${where}: missing ${lang} text`);
    }
  };
  if (dialogue.again) checkLine('again', dialogue.again, dialogue.speaker);
  const reachable = new Set([dialogue.start]);
  for (const id of ids) {
    const entry = dialogue.nodes[id];
    const speaker = entry.speaker ?? dialogue.speaker;
    checkLine(id, entry.line, speaker);
    if (entry.choices?.length && entry.next) problems.push(`${id}: choices and next`);
    if (entry.next) {
      reachable.add(entry.next);
      if (!dialogue.nodes[entry.next]) problems.push(`${id}: missing next ${entry.next}`);
    }
    // One place stays free for leaving the conversation.
    if ((entry.choices?.length ?? 0) > 8) problems.push(`${id}: more than eight choices`);
    for (const [index, choice] of (entry.choices ?? []).entries()) {
      const where = `${id}.${index + 1}`;
      for (const lang of langs) if (!choice.label?.[lang]?.trim()) problems.push(`${where}: missing ${lang} label`);
      checkLine(where, choice.response, speaker);
      if (choice.next !== null) {
        reachable.add(choice.next);
        if (!dialogue.nodes[choice.next]) problems.push(`${where}: missing next ${choice.next}`);
      }
    }
  }
  for (const id of ids) if (!reachable.has(id)) problems.push(`${id}: unreachable`);
  return problems;
}
