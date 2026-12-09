CREATE TABLE `workshop_members` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`seed_key` text,
	`subject` text,
	`data` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `members_identity` ON `workshop_members` (`owner`,`subject`);--> statement-breakpoint
CREATE UNIQUE INDEX `members_seed` ON `workshop_members` (`owner`,`seed_key`);--> statement-breakpoint
CREATE TABLE `workshop_parts` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`data` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`updated_at` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `workshop_parts_owner` ON `workshop_parts` (`owner`,`updated_at`);--> statement-breakpoint
CREATE TABLE `workshop_routes` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`part_id` text NOT NULL,
	`data` text NOT NULL,
	`author_id` text NOT NULL,
	`author_name` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `workshop_routes_part` ON `workshop_routes` (`owner`,`part_id`,`created_at`);