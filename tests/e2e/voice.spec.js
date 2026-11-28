import { test, expect } from '@playwright/test';
import { MISSION } from './helpers.js';

for (const [lang, start, play] of [
  ['de', '/de/', '/spielen/eigentlich-nur-ein-kleines-missverstaendnis/'],
  ['en', '/', '/play/merely-a-small-misunderstanding/'],
]) {
  test(`the intro is spoken in ${lang} with word-by-word subtitles`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(start);
    await page.evaluate((k) => localStorage.removeItem(k), `glimmer:save:${MISSION}`);
    const voice = page.waitForResponse((r) => r.url().includes(`/audio/voice/${lang}/intro.`) && r.url().endsWith('.mp3') && r.ok());
    const words = page.waitForResponse((r) => r.url().includes(`/audio/voice/${lang}/intro.`) && r.url().endsWith('.words.json') && r.ok());
    await page.goto(play);
    await page.getByRole('button', { name: lang === 'de' ? /Los geht/ : /^Start$/ }).first().click();
    await words;
    await voice;
  });
}
