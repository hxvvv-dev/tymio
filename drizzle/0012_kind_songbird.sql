CREATE TABLE `business_ownership_transfers` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`from_user_id` text NOT NULL,
	`target_user_id` text NOT NULL,
	`from_name` text NOT NULL,
	`target_name` text NOT NULL,
	`company_version` integer NOT NULL,
	`target_member_version` integer NOT NULL,
	`target_joined_at` text NOT NULL,
	`request_id` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`resolved_at` text,
	FOREIGN KEY (`company_id`) REFERENCES `business_companies`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "business_transfer_status" CHECK("business_ownership_transfers"."status" IN ('pending','accepted','cancelled','declined','expired','invalidated')),
	CONSTRAINT "business_transfer_distinct_users" CHECK("business_ownership_transfers"."from_user_id"<>"business_ownership_transfers"."target_user_id"),
	CONSTRAINT "business_transfer_versions" CHECK("business_ownership_transfers"."company_version">0 AND "business_ownership_transfers"."target_member_version">0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `business_transfer_request` ON `business_ownership_transfers` (`from_user_id`,`request_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `business_transfer_pending` ON `business_ownership_transfers` (`company_id`) WHERE "business_ownership_transfers"."status"='pending';--> statement-breakpoint
CREATE INDEX `business_transfer_target` ON `business_ownership_transfers` (`target_user_id`,`status`);--> statement-breakpoint
CREATE TABLE `business_recoveries` (
	`user_id` text NOT NULL,
	`request_id` text NOT NULL,
	`company_id` text NOT NULL,
	`payload_hash` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `request_id`),
	FOREIGN KEY (`company_id`) REFERENCES `business_companies`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `business_recovery_company` ON `business_recoveries` (`company_id`);