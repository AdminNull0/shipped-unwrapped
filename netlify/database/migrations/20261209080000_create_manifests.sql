-- Shipped: every generated year is a manifest row. The cohort of all rows is what ranks each developer.
CREATE TABLE manifests (
  handle               TEXT        NOT NULL,          -- lowercased GitHub login
  year                 INT         NOT NULL,
  serial               BIGSERIAL   UNIQUE,            -- stamped "No." on the bill of lading
  login                TEXT        NOT NULL,          -- display casing
  name                 TEXT,
  avatar_url           TEXT,
  total_contributions  INT         NOT NULL DEFAULT 0,
  commits              INT         NOT NULL DEFAULT 0,
  prs                  INT         NOT NULL DEFAULT 0,
  reviews              INT         NOT NULL DEFAULT 0,
  issues               INT         NOT NULL DEFAULT 0,
  private_contributions INT        NOT NULL DEFAULT 0,
  longest_streak       INT         NOT NULL DEFAULT 0,
  longest_streak_start DATE,
  longest_streak_end   DATE,
  current_streak       INT         NOT NULL DEFAULT 0,
  active_days          INT         NOT NULL DEFAULT 0,
  busiest_month        INT,
  busiest_month_total  INT         NOT NULL DEFAULT 0,
  busiest_weekday      INT,
  weekend_share        REAL        NOT NULL DEFAULT 0,
  best_day             DATE,
  best_day_total       INT         NOT NULL DEFAULT 0,
  peak_hour            INT,
  hour_sample          INT         NOT NULL DEFAULT 0,
  top_language         TEXT,
  language_count       INT         NOT NULL DEFAULT 0,
  languages            JSONB       NOT NULL DEFAULT '[]'::jsonb,
  top_repos            JSONB       NOT NULL DEFAULT '[]'::jsonb,
  calendar             JSONB       NOT NULL DEFAULT '{}'::jsonb,
  hour_histogram       JSONB       NOT NULL DEFAULT '[]'::jsonb,
  archetype            TEXT        NOT NULL,
  roast                TEXT,
  listed               BOOLEAN     NOT NULL DEFAULT FALSE,
  owner_key_hash       TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (handle, year)
);

CREATE INDEX manifests_year_total_idx  ON manifests (year, total_contributions);
CREATE INDEX manifests_year_listed_idx ON manifests (year, listed);

CREATE TABLE crews (
  slug       TEXT        PRIMARY KEY,
  name       TEXT        NOT NULL,
  year       INT         NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE crew_members (
  crew_slug TEXT NOT NULL REFERENCES crews (slug) ON DELETE CASCADE,
  handle    TEXT NOT NULL,
  position  INT  NOT NULL DEFAULT 0,
  PRIMARY KEY (crew_slug, handle)
);

-- Rate limiting lives in the database too: keys are lowercased handles or salted IP hashes, never raw IPs.
CREATE TABLE rate_events (
  key TEXT        NOT NULL,
  at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX rate_events_key_at_idx ON rate_events (key, at);
