CREATE TABLE pages (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  draft TEXT NOT NULL,
  public_slug TEXT UNIQUE,
  snapshot TEXT,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX pages_owner ON pages(owner, updated_at DESC);
--> statement-breakpoint
CREATE TABLE profiles (
  owner TEXT PRIMARY KEY,
  data TEXT NOT NULL
);
