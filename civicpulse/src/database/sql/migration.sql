-- ─────────────────────────────────────────────────────────────────────────────
-- CivicPulse — Initial Database Migration
-- Run: psql $DATABASE_URL -f prisma/migrations/001_initial/migration.sql
-- ─────────────────────────────────────────────────────────────────────────────

BEGIN;

-- ─── Extensions ──────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";     -- uuid_generate_v4()
CREATE EXTENSION IF NOT EXISTS "pg_trgm";        -- fuzzy text search
CREATE EXTENSION IF NOT EXISTS "unaccent";       -- accent-insensitive search

-- ─── Enums ───────────────────────────────────────────────────────────────────

CREATE TYPE "UserRole" AS ENUM ('CITIZEN', 'OFFICER', 'ADMIN');

CREATE TYPE "ComplaintStatus" AS ENUM (
  'PENDING', 'AI_PROCESSING', 'DUPLICATE',
  'OPEN', 'ASSIGNED', 'IN_PROGRESS',
  'RESOLVED', 'CLOSED', 'REJECTED'
);

CREATE TYPE "ComplaintCategory" AS ENUM (
  'ROADS', 'WATER', 'ELECTRICITY', 'SANITATION',
  'BUS_SERVICE', 'WOMEN_SAFETY', 'STREET_LIGHT',
  'PUBLIC_FACILITY', 'OTHER'
);

CREATE TYPE "Department" AS ENUM (
  'PWD', 'GCC', 'TANGEDCO', 'TWAD', 'MTC', 'POLICE', 'CMDA', 'OTHER'
);

CREATE TYPE "Priority" AS ENUM ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW');

CREATE TYPE "VoteType" AS ENUM ('UPVOTE');

CREATE TYPE "NotificationType" AS ENUM (
  'STATUS_CHANGE', 'COMMENT_ADDED', 'DUPLICATE_MERGED',
  'OFFICER_ASSIGNED', 'RESOLUTION_REQUEST', 'OTP'
);

CREATE TYPE "NotificationChannel" AS ENUM ('SMS', 'PUSH', 'EMAIL', 'IN_APP');

CREATE TYPE "ImageQuality" AS ENUM ('CLEAR', 'BLURRY', 'IRRELEVANT');

-- ─── users ───────────────────────────────────────────────────────────────────

CREATE TABLE users (
  id                   UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  mobile               VARCHAR(15)   NOT NULL UNIQUE,
  name                 VARCHAR(100),
  email                VARCHAR(255)  UNIQUE,
  role                 "UserRole"    NOT NULL DEFAULT 'CITIZEN',
  is_verified          BOOLEAN       NOT NULL DEFAULT FALSE,
  is_active            BOOLEAN       NOT NULL DEFAULT TRUE,
  avatar_url           TEXT,
  district             VARCHAR(100),
  taluk                VARCHAR(100),
  ward                 VARCHAR(100),
  password_hash        TEXT,
  refresh_token        TEXT,
  refresh_token_expiry TIMESTAMPTZ,
  created_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_mobile   ON users(mobile);
CREATE INDEX idx_users_role     ON users(role);
CREATE INDEX idx_users_taluk    ON users(taluk);

-- ─── otp_verifications ───────────────────────────────────────────────────────

CREATE TABLE otp_verifications (
  id         UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mobile     VARCHAR(15) NOT NULL,
  otp        VARCHAR(6)  NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  verified   BOOLEAN     NOT NULL DEFAULT FALSE,
  attempts   SMALLINT    NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_otp_mobile     ON otp_verifications(mobile);
CREATE INDEX idx_otp_expires_at ON otp_verifications(expires_at);

-- ─── officer_profiles ────────────────────────────────────────────────────────

CREATE TABLE officer_profiles (
  id              UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID         NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  employee_id     VARCHAR(50)  NOT NULL UNIQUE,
  department      "Department" NOT NULL,
  designation     VARCHAR(100) NOT NULL,
  zone            VARCHAR(100),
  taluks_managed  TEXT[]       NOT NULL DEFAULT '{}',
  wards_managed   TEXT[]       NOT NULL DEFAULT '{}',
  is_available    BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_officer_department ON officer_profiles(department);
CREATE INDEX idx_officer_available  ON officer_profiles(is_available);

-- ─── complaints ───────────────────────────────────────────────────────────────

CREATE TABLE complaints (
  id                   UUID                 PRIMARY KEY DEFAULT uuid_generate_v4(),
  complaint_no         VARCHAR(20)          NOT NULL UNIQUE,  -- CP-2024-0001
  title                VARCHAR(300)         NOT NULL,
  description          TEXT                 NOT NULL,
  category             "ComplaintCategory"  NOT NULL DEFAULT 'OTHER',
  status               "ComplaintStatus"    NOT NULL DEFAULT 'PENDING',
  priority             "Priority"           NOT NULL DEFAULT 'MEDIUM',
  department           "Department"         NOT NULL DEFAULT 'GCC',
  is_anonymous         BOOLEAN              NOT NULL DEFAULT FALSE,

  -- Author
  author_id            UUID                 NOT NULL REFERENCES users(id),

  -- Location
  latitude             DOUBLE PRECISION     NOT NULL,
  longitude            DOUBLE PRECISION     NOT NULL,
  address              TEXT,
  landmark             VARCHAR(255),
  ward                 VARCHAR(100),
  taluk                VARCHAR(100)         NOT NULL,
  district             VARCHAR(100)         NOT NULL DEFAULT 'Chennai',
  pincode              VARCHAR(10),

  -- AI results (stored as JSONB for flexibility)
  ai_classification    JSONB,
  ai_priority_score    REAL                 NOT NULL DEFAULT 0,
  ai_processed_at      TIMESTAMPTZ,

  -- Duplicate detection
  is_duplicate         BOOLEAN              NOT NULL DEFAULT FALSE,
  parent_complaint_id  UUID                 REFERENCES complaints(id),
  duplicate_count      INTEGER              NOT NULL DEFAULT 0,

  -- SLA
  sla_deadline         TIMESTAMPTZ,
  resolved_at          TIMESTAMPTZ,
  closed_at            TIMESTAMPTZ,

  -- Engagement
  vote_count           INTEGER              NOT NULL DEFAULT 0,

  created_at           TIMESTAMPTZ          NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ          NOT NULL DEFAULT NOW()
);

-- Core lookup indexes
CREATE INDEX idx_complaints_status       ON complaints(status);
CREATE INDEX idx_complaints_category     ON complaints(category);
CREATE INDEX idx_complaints_department   ON complaints(department);
CREATE INDEX idx_complaints_priority     ON complaints(priority);
CREATE INDEX idx_complaints_taluk        ON complaints(taluk);
CREATE INDEX idx_complaints_ward         ON complaints(ward);
CREATE INDEX idx_complaints_author       ON complaints(author_id);
CREATE INDEX idx_complaints_parent       ON complaints(parent_complaint_id);
CREATE INDEX idx_complaints_created_at   ON complaints(created_at DESC);
CREATE INDEX idx_complaints_vote_count   ON complaints(vote_count DESC);
CREATE INDEX idx_complaints_ai_score     ON complaints(ai_priority_score DESC);

-- Geo index for duplicate detection radius queries
CREATE INDEX idx_complaints_geo ON complaints USING GIST (
  ll_to_earth(latitude, longitude)
) WHERE is_duplicate = FALSE;

-- Full-text search on title + description
CREATE INDEX idx_complaints_fts ON complaints USING GIN (
  to_tsvector('english', title || ' ' || description)
);

-- ─── complaint_images ────────────────────────────────────────────────────────

CREATE TABLE complaint_images (
  id           UUID           PRIMARY KEY DEFAULT uuid_generate_v4(),
  complaint_id UUID           NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  url          TEXT           NOT NULL,
  public_id    VARCHAR(255)   NOT NULL,  -- Cloudinary public ID
  width        INTEGER,
  height       INTEGER,
  size_bytes   INTEGER,
  mime_type    VARCHAR(50),
  quality      "ImageQuality" NOT NULL DEFAULT 'CLEAR',
  is_primary   BOOLEAN        NOT NULL DEFAULT FALSE,
  ai_analysis  JSONB,
  created_at   TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_images_complaint_id ON complaint_images(complaint_id);

-- ─── complaint_status_history ────────────────────────────────────────────────

CREATE TABLE complaint_status_history (
  id            UUID               PRIMARY KEY DEFAULT uuid_generate_v4(),
  complaint_id  UUID               NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  from_status   "ComplaintStatus",
  to_status     "ComplaintStatus"  NOT NULL,
  note          TEXT,
  changed_by_id UUID               REFERENCES users(id),
  changed_at    TIMESTAMPTZ        NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_status_history_complaint ON complaint_status_history(complaint_id);
CREATE INDEX idx_status_history_changed   ON complaint_status_history(changed_at DESC);

-- ─── officer_assignments ─────────────────────────────────────────────────────

CREATE TABLE officer_assignments (
  id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  complaint_id    UUID        NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  officer_id      UUID        NOT NULL REFERENCES users(id),
  assigned_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  note            TEXT,
  field_visit_at  TIMESTAMPTZ,
  estimated_cost  NUMERIC(10,2)
);

CREATE INDEX idx_assignments_complaint ON officer_assignments(complaint_id);
CREATE INDEX idx_assignments_officer   ON officer_assignments(officer_id);
CREATE INDEX idx_assignments_active    ON officer_assignments(is_active);

-- ─── votes ───────────────────────────────────────────────────────────────────

CREATE TABLE votes (
  id           UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  complaint_id UUID        NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  user_id      UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type         "VoteType"  NOT NULL DEFAULT 'UPVOTE',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_vote_per_user UNIQUE (complaint_id, user_id)
);

CREATE INDEX idx_votes_complaint ON votes(complaint_id);
CREATE INDEX idx_votes_user      ON votes(user_id);

-- ─── comments ────────────────────────────────────────────────────────────────

CREATE TABLE comments (
  id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  complaint_id    UUID        NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  author_id       UUID        NOT NULL REFERENCES users(id),
  body            TEXT        NOT NULL,
  is_officer_note BOOLEAN     NOT NULL DEFAULT FALSE,
  parent_id       UUID        REFERENCES comments(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_comments_complaint ON comments(complaint_id);
CREATE INDEX idx_comments_author    ON comments(author_id);
CREATE INDEX idx_comments_parent    ON comments(parent_id);

-- ─── notifications ────────────────────────────────────────────────────────────

CREATE TABLE notifications (
  id           UUID                  PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID                  NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  complaint_id UUID                  REFERENCES complaints(id) ON DELETE SET NULL,
  type         "NotificationType"    NOT NULL,
  channel      "NotificationChannel" NOT NULL,
  title        VARCHAR(200)          NOT NULL,
  body         TEXT                  NOT NULL,
  is_read      BOOLEAN               NOT NULL DEFAULT FALSE,
  sent_at      TIMESTAMPTZ,
  read_at      TIMESTAMPTZ,
  meta         JSONB,
  created_at   TIMESTAMPTZ           NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user    ON notifications(user_id, is_read);
CREATE INDEX idx_notifications_created ON notifications(created_at DESC);

-- ─── complaint_embeddings ────────────────────────────────────────────────────

CREATE TABLE complaint_embeddings (
  id           UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  complaint_id UUID        NOT NULL UNIQUE REFERENCES complaints(id) ON DELETE CASCADE,
  embedding    REAL[]      NOT NULL,   -- float vector for cosine similarity
  text_hash    VARCHAR(64) NOT NULL,   -- SHA256 of title+description
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_embeddings_text_hash ON complaint_embeddings(text_hash);

-- ─── ward_stats ──────────────────────────────────────────────────────────────

CREATE TABLE ward_stats (
  id                    UUID                PRIMARY KEY DEFAULT uuid_generate_v4(),
  ward                  VARCHAR(100)        NOT NULL,
  taluk                 VARCHAR(100)        NOT NULL,
  district              VARCHAR(100)        NOT NULL DEFAULT 'Chennai',
  open_count            INTEGER             NOT NULL DEFAULT 0,
  resolved_count        INTEGER             NOT NULL DEFAULT 0,
  avg_resolution_hours  REAL,
  top_category          "ComplaintCategory",
  computed_at           TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_ward_taluk UNIQUE (ward, taluk)
);

CREATE INDEX idx_ward_stats_taluk ON ward_stats(taluk);

-- ─── Sequences (for human-readable complaint numbers) ────────────────────────

CREATE SEQUENCE complaint_number_seq START 1;

-- ─── Triggers — auto-update updated_at ───────────────────────────────────────

CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_officer_profiles_updated_at
  BEFORE UPDATE ON officer_profiles
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_complaints_updated_at
  BEFORE UPDATE ON complaints
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE TRIGGER set_comments_updated_at
  BEFORE UPDATE ON comments
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- ─── Trigger — keep vote_count in sync ───────────────────────────────────────

CREATE OR REPLACE FUNCTION sync_complaint_vote_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE complaints SET vote_count = vote_count + 1 WHERE id = NEW.complaint_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE complaints SET vote_count = vote_count - 1 WHERE id = OLD.complaint_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sync_vote_count
  AFTER INSERT OR DELETE ON votes
  FOR EACH ROW EXECUTE FUNCTION sync_complaint_vote_count();

-- ─── Trigger — auto-record status history on complaint update ─────────────────

CREATE OR REPLACE FUNCTION record_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO complaint_status_history
      (complaint_id, from_status, to_status, changed_at)
    VALUES
      (NEW.id, OLD.status, NEW.status, NOW());
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER auto_record_status_history
  AFTER UPDATE ON complaints
  FOR EACH ROW EXECUTE FUNCTION record_status_change();

COMMIT;