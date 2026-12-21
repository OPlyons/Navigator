-- The web Worker can insert submissions and reports. Publication is a separate,
-- owner-authorised D1 operation. The form never writes to publications.
CREATE TABLE IF NOT EXISTS submissions (
 receipt TEXT PRIMARY KEY NOT NULL,
 submitted_at INTEGER NOT NULL,
 area TEXT NOT NULL, category TEXT NOT NULL,
 title TEXT NOT NULL, body TEXT NOT NULL,
 place TEXT NOT NULL DEFAULT '', author TEXT NOT NULL DEFAULT '',
 url TEXT NOT NULL DEFAULT '', colour TEXT NOT NULL DEFAULT 'yellow',
 alt TEXT NOT NULL DEFAULT '',
 flags TEXT NOT NULL DEFAULT '[]', checked_at INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS submissions_age ON submissions(submitted_at);
CREATE TABLE IF NOT EXISTS pictures (
 receipt TEXT PRIMARY KEY NOT NULL REFERENCES submissions(receipt) ON DELETE CASCADE,
 picture_key TEXT NOT NULL DEFAULT (lower(hex(randomblob(16)))),
 width INTEGER NOT NULL CHECK(width BETWEEN 1 AND 1100),
 height INTEGER NOT NULL CHECK(height BETWEEN 1 AND 1250),
 pixels TEXT NOT NULL CHECK(width*height<=700000 AND length(pixels)=4*((width*height*2+2)/3))
) STRICT;
CREATE TABLE IF NOT EXISTS publications (
 id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
 receipt TEXT NOT NULL UNIQUE REFERENCES submissions(receipt) ON DELETE CASCADE,
 published_at INTEGER NOT NULL DEFAULT (unixepoch()*1000)
) STRICT;
CREATE TABLE IF NOT EXISTS reports (
 id TEXT PRIMARY KEY NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
 reason TEXT NOT NULL CHECK(reason IN ('privacy','spam','harm','outdated','other')),
 reported_at INTEGER NOT NULL
) STRICT;
CREATE VIEW IF NOT EXISTS public_notices AS
 SELECT p.id,s.area,s.category,s.title,s.body,s.place,s.author,s.url,s.colour,s.alt,
 p.published_at AS publishedAt,p.published_at+2419200000 AS expiresAt,
 EXISTS(SELECT 1 FROM pictures f WHERE f.receipt=p.receipt) AS hasPicture
 FROM publications p JOIN submissions s ON s.receipt=p.receipt
 WHERE p.published_at<=unixepoch()*1000 AND p.published_at>unixepoch()*1000-2419200000
 AND NOT EXISTS (SELECT 1 FROM reports r WHERE r.id=p.id);
CREATE VIEW IF NOT EXISTS pending_review AS
 SELECT s.receipt,s.submitted_at,s.area,s.category,s.title,s.body,s.place,s.author,s.url,s.colour,s.alt,
 s.flags,s.checked_at,(SELECT picture_key FROM pictures f WHERE f.receipt=s.receipt) AS pictureKey,
 EXISTS(SELECT 1 FROM pictures f WHERE f.receipt=s.receipt) AS hasPicture
 FROM submissions s WHERE NOT EXISTS (SELECT 1 FROM publications p WHERE p.receipt=s.receipt)
 AND s.submitted_at>unixepoch()*1000-2419200000;
