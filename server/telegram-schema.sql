CREATE TABLE IF NOT EXISTS telegram_posts (
  post_key TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,
  update_id INTEGER NOT NULL,
  payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS telegram_posts_sequence ON telegram_posts(seq);
