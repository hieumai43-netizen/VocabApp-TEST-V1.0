CREATE TABLE IF NOT EXISTS reviewers(uid TEXT PRIMARY KEY,lang TEXT NOT NULL CHECK(lang IN ('ja','en','cn','ko')),name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS caption_reviews(id INTEGER PRIMARY KEY AUTOINCREMENT,uid TEXT NOT NULL,item TEXT NOT NULL,idx INTEGER NOT NULL,lang TEXT NOT NULL,old TEXT NOT NULL,proposed TEXT NOT NULL,start REAL NOT NULL,end REAL NOT NULL,status TEXT NOT NULL DEFAULT 'pending',created INTEGER NOT NULL,reviewer_uid TEXT,reviewer_name TEXT,reviewed INTEGER,admin_uid TEXT,decided INTEGER);
CREATE INDEX IF NOT EXISTS review_queue ON caption_reviews(status,lang,id);
