CREATE TABLE `daily_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`source_kind` text NOT NULL,
	`source_id` text NOT NULL,
	`source_key` text NOT NULL,
	`title` text NOT NULL,
	`day` text NOT NULL,
	`done` integer DEFAULT 0 NOT NULL,
	`rank` integer DEFAULT 30 NOT NULL,
	`time` text,
	`version` integer DEFAULT 1 NOT NULL,
	`edited` integer DEFAULT 0 NOT NULL,
	`priority` text DEFAULT 'normal' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `daily_entries_source` ON `daily_entries` (`user_id`,`source_key`);--> statement-breakpoint
CREATE INDEX `daily_entries_user_day` ON `daily_entries` (`user_id`,`day`);--> statement-breakpoint
CREATE TABLE `daily_generations` (
	`user_id` text PRIMARY KEY NOT NULL,
	`day` text NOT NULL,
	`timezone` text NOT NULL,
	`last_attempt` integer DEFAULT 0 NOT NULL
);
