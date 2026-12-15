-- Initial D1 schema for dynamic Telegram-to-Blog posts and workflow jobs

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  level INTEGER NOT NULL DEFAULT 5,
  level_label TEXT NOT NULL,
  level_short TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  source_name TEXT NOT NULL,
  source_repo TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  source_type TEXT NOT NULL DEFAULT 'url',
  date_label TEXT NOT NULL,
  word_count INTEGER NOT NULL DEFAULT 0,
  read_time TEXT NOT NULL,
  tags_json TEXT NOT NULL DEFAULT '[]',
  cover_key TEXT NOT NULL,
  diagram_key TEXT NOT NULL DEFAULT '',
  chart_key TEXT NOT NULL DEFAULT '',
  markdown_key TEXT NOT NULL,
  visual_count INTEGER NOT NULL DEFAULT 3,
  status TEXT NOT NULL DEFAULT 'draft',
  preview_token TEXT NOT NULL,
  telegram_chat_id TEXT,
  telegram_message_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  published_at TEXT
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  workflow_instance_id TEXT,
  telegram_chat_id TEXT NOT NULL,
  telegram_message_id INTEGER,
  media_group_id TEXT,
  input_type TEXT NOT NULL,
  input_url TEXT,
  input_text TEXT,
  status TEXT NOT NULL DEFAULT 'queued',
  post_slug TEXT,
  error_message TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS job_media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id TEXT NOT NULL,
  media_group_id TEXT,
  telegram_file_id TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  caption TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_posts_status_created ON posts(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_preview_token ON posts(preview_token);
CREATE INDEX IF NOT EXISTS idx_jobs_chat_status ON jobs(telegram_chat_id, status);
CREATE INDEX IF NOT EXISTS idx_jobs_media_group ON jobs(media_group_id);
CREATE INDEX IF NOT EXISTS idx_job_media_job ON job_media(job_id);
CREATE INDEX IF NOT EXISTS idx_job_media_group ON job_media(media_group_id);
