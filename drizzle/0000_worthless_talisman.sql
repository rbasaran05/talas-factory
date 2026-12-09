CREATE TABLE `crm_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`quote_id` text,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `crm_assets_owner` ON `crm_assets` (`owner`);--> statement-breakpoint
CREATE TABLE `crm_companies` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`data` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `crm_companies_owner` ON `crm_companies` (`owner`);--> statement-breakpoint
CREATE TABLE `crm_counters` (
	`owner` text NOT NULL,
	`year` integer NOT NULL,
	`value` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner`, `year`)
);
--> statement-breakpoint
CREATE TABLE `crm_drafts` (
	`owner` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `crm_quotes` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`number` text NOT NULL,
	`customer_id` text NOT NULL,
	`stage` text NOT NULL,
	`data` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`pdf_key` text,
	`pdf_filename` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `crm_quotes_owner` ON `crm_quotes` (`owner`);--> statement-breakpoint
CREATE UNIQUE INDEX `crm_quote_number` ON `crm_quotes` (`owner`,`number`);--> statement-breakpoint
CREATE TABLE `crm_settings` (
	`owner` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL
);
