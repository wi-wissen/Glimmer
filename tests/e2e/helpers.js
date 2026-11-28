export const MISSION = 'small-misunderstanding';

/** A save game in the given room, with cutscenes already seen so the room opens directly. */
export function saveAt(room, extra = {}) {
  const rooms = ['cabinet', 'arboretum', 'workshop', 'observation-deck', 'core'];
  return {
    version: 1, missionId: MISSION, room, found: {}, inventory: [], consumed: [], shards: [],
    seenScenes: ['intro', ...rooms.flatMap((r) => [`${r}-enter`, `${r}-leave`])], used: {}, minigames: [], ...extra,
  };
}

/** Open the game at a save and enter the current room. */
export async function openRoom(page, save, lang = 'de') {
  await page.goto(lang === 'de' ? '/de/' : '/');
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [`glimmer:save:${MISSION}`, save]);
  await page.goto(lang === 'de' ? '/spielen/eigentlich-nur-ein-kleines-missverstaendnis/' : '/play/merely-a-small-misunderstanding/');
  await page.getByRole('button', { name: lang === 'de' ? /Weiterspielen|Los geht/ : /Continue|Let's go/ }).first().click();
  await page.locator('.glimmer-scene').waitFor();
  await page.waitForTimeout(400);
}

/** Rectangle b lies inside rectangle a (1 px tolerance). */
export const inside = (a, b) => b.x >= a.x - 1 && b.y >= a.y - 1 && b.x + b.width <= a.x + a.width + 1 && b.y + b.height <= a.y + a.height + 1;
