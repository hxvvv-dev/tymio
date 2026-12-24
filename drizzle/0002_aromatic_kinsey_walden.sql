CREATE TABLE `mail_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`mailbox_id` text NOT NULL,
	`message_id` text NOT NULL,
	`received` text NOT NULL,
	`data` text NOT NULL,
	`deleted` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mail_documents_source` ON `mail_documents` (`user_id`,`mailbox_id`,`message_id`);--> statement-breakpoint
CREATE INDEX `mail_documents_user_date` ON `mail_documents` (`user_id`,`received`);--> statement-breakpoint
CREATE TABLE `mail_files` (
	`document_id` text NOT NULL,
	`hash` text NOT NULL,
	`name` text NOT NULL,
	`size` integer NOT NULL,
	`mime` text NOT NULL,
	PRIMARY KEY(`document_id`, `hash`),
	FOREIGN KEY (`document_id`) REFERENCES `mail_documents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `mail_oauth` (
	`state` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`provider` text NOT NULL,
	`verifier` text NOT NULL,
	`since` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `mailboxes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`provider` text NOT NULL,
	`address` text NOT NULL,
	`tokens` text NOT NULL,
	`enabled` integer DEFAULT 1 NOT NULL,
	`since` text NOT NULL,
	`last_sync` text,
	`cursor` text,
	`scan_end` text,
	`lease` text,
	`lease_until` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mailboxes_user_provider_address` ON `mailboxes` (`user_id`,`provider`,`address`);--> statement-breakpoint
CREATE TABLE `plan_entitlements` (
	`user_id` text PRIMARY KEY NOT NULL,
	`plan` text NOT NULL,
	`status` text NOT NULL,
	`expires` text NOT NULL,
	`source` text NOT NULL
);
