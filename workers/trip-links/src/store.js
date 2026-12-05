// Every database query of the Worker, in one place. D1 is SQLite: `?1, ?2 …` are placeholders, filled by .bind(…),
// so a value is never pasted into the SQL text (which is what keeps SQL injection out).
import { newId } from './ids.js';

// A map without its picture (the picture is only loaded by getImage)
export function getMap(db, id) {
  return db.prepare('SELECT id, state, view, lang, token_hash, created_at, updated_at, deleted_at FROM maps WHERE id = ?1').bind(id).first();
}

// A new row; tries another id in the (very unlikely) case that the random one is taken
export async function createMap(db, { state, view, lang, tokenHash, png }) {
  const now = Date.now();
  for (let attempt = 0; attempt < 5; attempt++) {
    const id = newId();
    const res = await db.prepare(
      'INSERT INTO maps (id, state, view, lang, token_hash, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6) ON CONFLICT (id) DO NOTHING',
    ).bind(id, state, view, lang, tokenHash, now).run();
    if (res.meta.changes === 1) {
      if (png) await putImage(db, id, png, now);
      return { id, updated_at: now };
    }
  }
  throw new Error('no free id');
}

export async function updateMap(db, id, { state, view, lang, png }) {
  const now = Date.now();
  await db.prepare('UPDATE maps SET state = ?2, view = ?3, lang = ?4, updated_at = ?5 WHERE id = ?1 AND deleted_at IS NULL')
    .bind(id, state, view, lang, now).run();
  if (png) await putImage(db, id, png, now);
  return { updated_at: now };
}

// Removing keeps the row (so the link can say "removed" instead of "not found") but forgets the map and its picture
export async function removeMap(db, id) {
  const now = Date.now();
  await db.batch([
    db.prepare('UPDATE maps SET state = NULL, deleted_at = ?2, updated_at = ?2 WHERE id = ?1').bind(id, now),
    db.prepare('DELETE FROM images WHERE id = ?1').bind(id),
  ]);
}

function putImage(db, id, png, now) {
  return db.prepare('INSERT INTO images (id, png, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT (id) DO UPDATE SET png = ?2, updated_at = ?3')
    .bind(id, png, now).run();
}

// -> { png: ArrayBuffer, updated_at } or null
export async function getImage(db, id) {
  const row = await db.prepare('SELECT png, updated_at FROM images WHERE id = ?1').bind(id).first();
  return row ? { png: new Uint8Array(row.png), updated_at: row.updated_at } : null;
}

// The version of the picture (when it was last replaced), or null when the map has none
export async function imageVersion(db, id) {
  const row = await db.prepare('SELECT updated_at FROM images WHERE id = ?1').bind(id).first();
  return row ? row.updated_at : null;
}

/* ---------- counting (totals per day, nothing else) ---------- */

export const today = (now = new Date()) => now.toISOString().slice(0, 10);

export function count(db, event, n = 1) {
  return db.prepare('INSERT INTO daily_counts (day, event, n) VALUES (?1, ?2, ?3) ON CONFLICT (day, event) DO UPDATE SET n = n + ?3')
    .bind(today(), event, n).run();
}
