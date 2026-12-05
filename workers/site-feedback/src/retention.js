// The daily clean-up (the cron in wrangler.toml):
//  - rate-limit counters of earlier days (they hold hashed addresses);
//  - email addresses 90 days after a message was closed, and in any case 180 days after it was sent;
//  - messages marked spam or held, 30 days after they were sent (held ones the owner kept are set to `read` first).
import { today } from './limits.js';

const DAY = 86400000;
export const EMAIL_AFTER_CLOSED = 90 * DAY;
export const EMAIL_MAX_AGE = 180 * DAY;
export const SPAM_MAX_AGE = 30 * DAY;

export async function clean(db, now = Date.now()) {
  await db.batch([
    db.prepare('DELETE FROM limits WHERE hour < ?1').bind(today(new Date(now))),
    db.prepare('UPDATE feedback SET email = NULL WHERE email IS NOT NULL AND ((closed_at IS NOT NULL AND closed_at < ?1) OR created_at < ?2)')
      .bind(now - EMAIL_AFTER_CLOSED, now - EMAIL_MAX_AGE),
    db.prepare("DELETE FROM feedback WHERE status IN ('spam', 'held') AND created_at < ?1").bind(now - SPAM_MAX_AGE),
  ]);
}
