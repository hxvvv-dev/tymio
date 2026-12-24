CREATE TABLE `enterprise_configurations` (
	`user_id` text PRIMARY KEY NOT NULL,
	`seats` integer NOT NULL,
	`interval` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `event_note_preferences` (
	`user_id` text PRIMARY KEY NOT NULL,
	`enabled` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `event_notes` (
	`user_id` text NOT NULL,
	`item_id` text NOT NULL,
	`start` text NOT NULL,
	`text` text DEFAULT '' NOT NULL,
	`dismissed` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `item_id`, `start`)
);
