CREATE TABLE `workspace_activity` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`actor_id` text NOT NULL,
	`actor_name` text NOT NULL,
	`module` text NOT NULL,
	`action` text NOT NULL,
	`label` text NOT NULL,
	`target_id` text,
	`target_label` text DEFAULT '' NOT NULL,
	`status` text NOT NULL,
	`routine` integer DEFAULT 0 NOT NULL,
	`started_at` text NOT NULL,
	`finished_at` text,
	`error_code` integer
);
--> statement-breakpoint
CREATE INDEX `workspace_activity_owner_time` ON `workspace_activity` (`owner`,`started_at`,`id`);--> statement-breakpoint
CREATE INDEX `workspace_activity_actor_time` ON `workspace_activity` (`owner`,`actor_id`,`started_at`);