CREATE TABLE `crm_quote_price_events` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`quote_id` text NOT NULL,
	`data` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `crm_price_history` ON `crm_quote_price_events` (`owner`,`quote_id`,`created_at`);