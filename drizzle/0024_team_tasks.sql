CREATE TABLE team_units(owner TEXT NOT NULL,id TEXT NOT NULL,name TEXT NOT NULL,name_key TEXT NOT NULL,revision INTEGER NOT NULL,PRIMARY KEY(owner,id),UNIQUE(owner,name_key));
--> statement-breakpoint
CREATE TABLE permission_groups(owner TEXT NOT NULL,id TEXT NOT NULL,name TEXT NOT NULL,name_key TEXT NOT NULL,rights TEXT NOT NULL,revision INTEGER NOT NULL,PRIMARY KEY(owner,id),UNIQUE(owner,name_key));
--> statement-breakpoint
CREATE TABLE team_membership(owner TEXT NOT NULL,member TEXT NOT NULL,unit TEXT,permission_group TEXT,revision INTEGER NOT NULL,PRIMARY KEY(owner,member),FOREIGN KEY(owner,unit) REFERENCES team_units(owner,id),FOREIGN KEY(owner,permission_group) REFERENCES permission_groups(owner,id));
--> statement-breakpoint
CREATE INDEX team_unit_members ON team_membership(owner,unit);
--> statement-breakpoint
CREATE TABLE team_tasks(owner TEXT NOT NULL,id TEXT NOT NULL,title TEXT NOT NULL,note TEXT NOT NULL,due TEXT NOT NULL,sender TEXT NOT NULL,sender_unit TEXT,recipient TEXT NOT NULL,target TEXT NOT NULL CHECK(target IN ('unit','person')),assignee TEXT,state TEXT NOT NULL CHECK(state IN ('open','working','done')),revision INTEGER NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,finished_at TEXT,PRIMARY KEY(owner,id));
--> statement-breakpoint
CREATE INDEX team_tasks_recipient ON team_tasks(owner,recipient,state);
--> statement-breakpoint
CREATE INDEX team_tasks_sender ON team_tasks(owner,sender);
--> statement-breakpoint
CREATE INDEX team_tasks_assignee ON team_tasks(owner,assignee,state);
