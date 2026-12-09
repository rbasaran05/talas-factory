CREATE TABLE reversal_requests (
 owner TEXT NOT NULL, id TEXT NOT NULL, kind TEXT NOT NULL, target TEXT NOT NULL, item TEXT NOT NULL,
 revision INTEGER NOT NULL, label TEXT NOT NULL, reason TEXT NOT NULL,
 requester TEXT NOT NULL, requester_name TEXT NOT NULL, requester_subject TEXT,
 requested_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 reviewer TEXT, reviewer_name TEXT, reviewed_at TEXT, review_note TEXT, prior_data TEXT,
 PRIMARY KEY(owner,id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX reversal_open ON reversal_requests(owner,kind,target,item) WHERE status='pending';
--> statement-breakpoint
CREATE INDEX reversal_history ON reversal_requests(owner,requested_at);
