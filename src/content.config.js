import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { Mission, Room, MissionText } from './content/schemas.js';

// All mission content lives in public/missions/<mission-id>/ (served as-is to the game);
// these collections read and validate it at build time.
const base = './public/missions';

export const collections = {
  missions: defineCollection({
    loader: glob({ base, pattern: '*/mission.json', generateId: ({ entry }) => entry.split('/')[0] }),
    schema: Mission,
  }),
  rooms: defineCollection({
    // id: "<mission>/<room>"
    loader: glob({ base, pattern: '*/rooms/*/room.json', generateId: ({ entry }) => entry.replace(/\/rooms\//, '/').replace(/\/room\.json$/, '') }),
    schema: Room,
  }),
  texts: defineCollection({
    // id: "<mission>/<lang>"
    loader: glob({ base, pattern: '*/text/*.json', generateId: ({ entry }) => entry.replace(/\/text\//, '/').replace(/\.json$/, '') }),
    schema: MissionText,
  }),
};
