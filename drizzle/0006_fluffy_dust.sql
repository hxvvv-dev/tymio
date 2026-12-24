CREATE TABLE `mail_seen` (
	`user_id` text NOT NULL,
	`mailbox_id` text NOT NULL,
	`message_id` text NOT NULL,
	`processed_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `mailbox_id`, `message_id`)
);
--> statement-breakpoint
ALTER TABLE `mailboxes` ADD `sync_floor` text;--> statement-breakpoint
ALTER TABLE `mailboxes` ADD `connected` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `mailboxes` ADD `last_attempt` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `mailboxes` ADD `sync_failures` integer DEFAULT 0 NOT NULL;