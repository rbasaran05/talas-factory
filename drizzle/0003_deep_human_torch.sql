CREATE TABLE `workshop_attempts` (
	`owner` text NOT NULL,
	`key` text NOT NULL,
	`count` integer NOT NULL,
	`window_at` integer NOT NULL,
	PRIMARY KEY(`owner`, `key`)
);
--> statement-breakpoint
CREATE TABLE `workshop_logins` (
	`member_id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`username` text NOT NULL,
	`hash` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`must_change` integer DEFAULT 1 NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `workshop_username` ON `workshop_logins` (`owner`,`username`);--> statement-breakpoint
CREATE TABLE `workshop_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`member_id` text NOT NULL,
	`native_subject` text NOT NULL,
	`expires_at` integer NOT NULL,
	`credential_version` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `workshop_sessions_member` ON `workshop_sessions` (`owner`,`member_id`);