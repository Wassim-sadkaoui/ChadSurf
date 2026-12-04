CREATE TABLE users (
 id TEXT PRIMARY KEY, "firstName" TEXT NOT NULL, "lastName" TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
 password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('SURFER','ADMIN')),
 "createdAt" TIMESTAMPTZ(3) NOT NULL, location TEXT NOT NULL DEFAULT '', level TEXT NOT NULL DEFAULT 'Beginner',
 units TEXT NOT NULL DEFAULT 'Metric', "publicProfile" BOOLEAN NOT NULL DEFAULT FALSE,
 "researchConsent" BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE TABLE tokens (
 digest TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires BIGINT NOT NULL
);
CREATE INDEX tokens_expiration ON tokens(expires);
CREATE TABLE spots (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL, country TEXT NOT NULL,
 latitude DOUBLE PRECISION CHECK(latitude BETWEEN -90 AND 90), longitude DOUBLE PRECISION CHECK(longitude BETWEEN -180 AND 180),
 description TEXT NOT NULL DEFAULT '', image TEXT, source TEXT NOT NULL,
 "createdAt" TIMESTAMPTZ(3) NOT NULL, "updatedAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE TABLE sessions (
 id TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "spotId" TEXT NOT NULL REFERENCES spots(id), date TIMESTAMPTZ(3) NOT NULL, "endedAt" TIMESTAMPTZ(3),
 "pausedAt" TIMESTAMPTZ(3), "pausedMs" BIGINT NOT NULL DEFAULT 0 CHECK("pausedMs">=0),
 duration DOUBLE PRECISION GENERATED ALWAYS AS (
 CASE WHEN "endedAt" IS NOT NULL THEN FLOOR(GREATEST(0, EXTRACT(EPOCH FROM ("endedAt" - date)) - "pausedMs"/1000.0)) END
 ) STORED, status TEXT NOT NULL CHECK(status IN ('ACTIVE','COMPLETED','CANCELLED')),
 conditions TEXT, "createdAt" TIMESTAMPTZ(3) NOT NULL, "updatedAt" TIMESTAMPTZ(3) NOT NULL,
 CHECK((status = 'COMPLETED' AND "endedAt" > date AND "endedAt" IS NOT NULL) OR
 (status != 'COMPLETED' AND "endedAt" IS NULL))
);
CREATE UNIQUE INDEX one_active_session ON sessions("userId") WHERE status='ACTIVE';
CREATE INDEX session_owner_date ON sessions("userId",date);
CREATE INDEX session_spot_date ON sessions("spotId",date);
CREATE TABLE reports (
 "sessionId" TEXT PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,
 swimmers INTEGER CHECK(swimmers >= 0), surfers INTEGER CHECK(surfers >= 0),
 participants INTEGER CHECK(participants >= 0), fishing INTEGER CHECK(fishing >= 0),
 leisure INTEGER CHECK(leisure >= 0), sailing INTEGER CHECK(sailing >= 0),
 notes TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('DRAFT','COMPLETE')),
 "productAnswer" TEXT NOT NULL CHECK("productAnswer" IN ('UNKNOWN','NONE','DECLINED','SELECTED')),
 assessed BOOLEAN NOT NULL, "createdAt" TIMESTAMPTZ(3) NOT NULL, "updatedAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE TABLE observations (
 id TEXT PRIMARY KEY, "sessionId" TEXT NOT NULL REFERENCES reports("sessionId") ON DELETE CASCADE,
 category TEXT NOT NULL, severity INTEGER CHECK(severity BETWEEN 1 AND 5), description TEXT,
 latitude DOUBLE PRECISION CHECK(latitude BETWEEN -90 AND 90), longitude DOUBLE PRECISION CHECK(longitude BETWEEN -180 AND 180),
 photos JSONB, date TIMESTAMPTZ(3) NOT NULL, UNIQUE("sessionId",category)
);
CREATE INDEX observation_category ON observations(category,"sessionId");
CREATE TABLE products (
 "sessionId" TEXT NOT NULL REFERENCES reports("sessionId") ON DELETE CASCADE,
 product TEXT NOT NULL, PRIMARY KEY("sessionId",product)
);
CREATE TABLE favorites (
 "userId" TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "spotId" TEXT NOT NULL REFERENCES spots(id), PRIMARY KEY("userId","spotId")
);
