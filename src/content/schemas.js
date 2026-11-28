/**
 * The content contract: every mission folder under public/missions/<id>/ must match these schemas.
 * Used by src/content.config.js (the build fails on a mismatch) and by tests/content (cross-file checks).
 */
import { z } from 'astro/zod';

/** Lowercase ASCII, kebab-case: mission, room, item, track and cutscene ids. */
export const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'kebab-case id');
/** Line ids: "<context>.<name>", each part kebab-case, e.g. "intro.ship-welcome", "hint.level-2". */
export const LineId = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)+$/, 'line id');
export const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'hex colour #rrggbb');
export const Radius = z.enum(['none', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', 'full']);
export const LANGS = ['en', 'de'];
/** A text in both languages. */
export const Localized = z.object({ en: z.string().min(1), de: z.string().min(1) }).strict();
/** A box in source pixels: [x0, y0, x1, y1], inclusive. */
export const Box = z.tuple([z.number().int().min(0), z.number().int().min(0), z.number().int().min(0), z.number().int().min(0)])
  .refine(([x0, y0, x1, y1]) => x1 > x0 && y1 > y0, 'box must have x1 > x0 and y1 > y0');

const Font = z.object({ family: z.string().min(1), weights: z.array(z.number().int().min(100).max(900)).min(1) }).strict();

export const Colors = z.object({
  background: Hex, surface: Hex, text: Hex, muted: Hex, accent: Hex, primary: Hex, onPrimary: Hex, line: Hex,
}).strict();

export const Theme = z.object({
  colors: Colors,
  fonts: z.object({ display: Font, body: Font }).strict(),
  radius: Radius,
  buttonRadius: Radius,
}).strict();

export const Cutscene = z.object({
  /** Image behind the narration, relative to the mission folder. */
  background: z.string().min(1),
  /** Line ids from text/<lang>.json, played in order. */
  lines: z.array(LineId).min(1),
}).strict();

export const Mission = z.object({
  id: Id,
  /** URL segment per language (the German page gets a German address); defaults to the id. */
  slug: z.object({ en: Id, de: Id }).strict().optional(),
  /** Position in the collection. */
  order: z.number().int().min(1),
  /** draft: in the works, not listed as playable; playable: complete and checked strictly. */
  status: z.enum(['draft', 'playable']),
  title: Localized,
  tagline: Localized,
  description: Localized,
  genre: Localized,
  theme: Theme,
  helper: z.object({ name: Localized, image: z.string().min(1), voice: Id }).strict(),
  /** Speakers that appear in text lines: id → display name. */
  cast: z.record(Id, z.object({ name: Localized, voice: Id }).strict()),
  /** Room ids in play order; each has rooms/<id>/room.json. */
  rooms: z.array(Id).min(1),
  cutscenes: z.record(Id, Cutscene),
  /** Cutscene ids played before the first room and after the last one. */
  intro: Id,
  outro: Id,
  /** Languages with recorded voices (audio/voice/<lang>/); the game asks for voice files only for these. */
  voices: z.array(z.enum(['en', 'de'])).default([]),
  music: z.object({
    /** Track ids; each has audio/music/<id>.mp3. Played one after another with pauses. */
    tracks: z.array(Id).min(1),
  }).strict(),
}).strict();

export const Item = z.object({
  id: Id,
  /** Bounding box of the item mask in scene pixels. */
  bbox: Box,
  /** Box of the "found" patch (bbox plus feathered margin) in scene pixels. */
  patch: Box,
  /** Kept in the inventory after it is found (used in a later room). */
  inventory: z.boolean().default(false),
  /** One of the lens parts the story is about. */
  key: z.boolean().default(false),
}).strict();

/** A spot in the scene that needs an inventory item; using it plays a line. */
export const Interaction = z.object({
  id: Id,
  bbox: Box,
  /** Inventory item id (found in an earlier room) the player has to use here. */
  needs: Id,
  /** Item in this room that can only be collected after the interaction. */
  unlocks: Id.optional(),
  /** Line played when the spot is clicked without the item, and after using it. */
  lineWithout: LineId,
  lineDone: LineId,
}).strict();

export const Minigame = z.object({
  type: z.enum(['conduits', 'tuning']),
  /** Free-form settings of that mini-game type (validated by the mini-game's own module). */
  config: z.record(z.string(), z.unknown()),
}).strict();

export const Room = z.object({
  id: Id,
  scene: z.object({ width: z.number().int().positive(), height: z.number().int().positive() }).strict(),
  items: z.array(Item).min(1),
  interactions: z.array(Interaction).default([]),
  /** Cutscene ids from mission.json played when the room opens and when all items are found. */
  enter: Id.optional(),
  leave: Id.optional(),
  minigame: Minigame.optional(),
}).strict();

export const Line = z.object({ speaker: Id, text: z.string().min(1) }).strict();

export const MissionText = z.object({
  rooms: z.record(Id, z.string().min(1)),
  items: z.record(Id, z.string().min(1)),
  /** Every spoken or shown line: cutscenes, room clues, hints, interactions, memory shards. */
  lines: z.record(LineId, Line),
  /** Helper barks for the three hint levels and success, picked at random. */
  helper: z.object({
    idle: z.array(z.string().min(1)).min(1),
    hint: z.tuple([z.array(z.string().min(1)).min(1), z.array(z.string().min(1)).min(1), z.array(z.string().min(1)).min(1)]),
    found: z.array(z.string().min(1)).min(1),
  }).strict(),
}).strict();
