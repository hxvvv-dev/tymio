CREATE TABLE `business_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`actor_id` text NOT NULL,
	`actor_name` text NOT NULL,
	`entity_type` text NOT NULL,
	`action` text NOT NULL,
	`entity_id` text NOT NULL,
	`detail` text NOT NULL,
	`request_id` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `business_companies`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `business_audit_company` ON `business_audit` (`company_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `business_audit_request` ON `business_audit` (`company_id`,`request_id`);--> statement-breakpoint
CREATE TABLE `business_companies` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`timezone` text DEFAULT 'Europe/Paris' NOT NULL,
	`currency` text DEFAULT 'EUR' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "business_company_version" CHECK("business_companies"."version">0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `business_companies_owner_name` ON `business_companies` (`owner_id`,`name_key`);--> statement-breakpoint
CREATE TABLE `business_contacts` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`address` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`archived` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `business_companies`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "business_contact_kind" CHECK("business_contacts"."kind" IN ('customer','supplier')),
	CONSTRAINT "business_contact_version" CHECK("business_contacts"."version">0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `business_contact_name` ON `business_contacts` (`company_id`,`kind`,`name_key`);--> statement-breakpoint
CREATE INDEX `business_contacts_company` ON `business_contacts` (`company_id`,`kind`,`archived`);--> statement-breakpoint
CREATE TABLE `business_invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`role` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`revoked` integer DEFAULT 0 NOT NULL,
	`used_by` text,
	`used_at` text,
	FOREIGN KEY (`company_id`) REFERENCES `business_companies`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "business_invitation_role" CHECK("business_invitations"."role" IN ('manager','sales','accountant','employee'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `business_invitation_hash` ON `business_invitations` (`token_hash`);--> statement-breakpoint
CREATE INDEX `business_invitations_company` ON `business_invitations` (`company_id`);--> statement-breakpoint
CREATE TABLE `business_members` (
	`company_id` text NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`joined_at` text NOT NULL,
	PRIMARY KEY(`company_id`, `user_id`),
	FOREIGN KEY (`company_id`) REFERENCES `business_companies`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "business_member_role" CHECK("business_members"."role" IN ('owner','manager','sales','accountant','employee'))
);
--> statement-breakpoint
CREATE INDEX `business_members_user` ON `business_members` (`user_id`);--> statement-breakpoint
CREATE TABLE `business_products` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`sku` text NOT NULL,
	`sku_key` text NOT NULL,
	`name` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`category` text DEFAULT '' NOT NULL,
	`barcode` text DEFAULT '' NOT NULL,
	`unit` text DEFAULT 'unité' NOT NULL,
	`cost_cents` integer DEFAULT 0 NOT NULL,
	`sale_cents` integer DEFAULT 0 NOT NULL,
	`vat_bps` integer DEFAULT 2000 NOT NULL,
	`min_quantity` integer DEFAULT 0 NOT NULL,
	`max_quantity` integer DEFAULT 0 NOT NULL,
	`quantity` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`archived` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `business_companies`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "business_product_quantity" CHECK("business_products"."quantity">=0 AND "business_products"."quantity"<=1000000),
	CONSTRAINT "business_product_money" CHECK("business_products"."cost_cents">=0 AND "business_products"."cost_cents"<=100000000 AND "business_products"."sale_cents">=0 AND "business_products"."sale_cents"<=100000000),
	CONSTRAINT "business_product_minimum" CHECK("business_products"."min_quantity">=0 AND "business_products"."min_quantity"<=1000000 AND "business_products"."max_quantity">="business_products"."min_quantity" AND "business_products"."max_quantity"<=1000000),
	CONSTRAINT "business_product_vat" CHECK("business_products"."vat_bps">=0 AND "business_products"."vat_bps"<=10000),
	CONSTRAINT "business_product_version" CHECK("business_products"."version">0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `business_product_sku` ON `business_products` (`company_id`,`sku_key`);--> statement-breakpoint
CREATE INDEX `business_products_company` ON `business_products` (`company_id`,`archived`);--> statement-breakpoint
CREATE TABLE `business_stock_movements` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`product_id` text NOT NULL,
	`delta` integer NOT NULL,
	`quantity_after` integer NOT NULL,
	`reason` text NOT NULL,
	`actor_id` text NOT NULL,
	`actor_name` text NOT NULL,
	`product_name` text NOT NULL,
	`sku` text NOT NULL,
	`request_id` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `business_companies`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `business_products`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "business_stock_delta" CHECK("business_stock_movements"."delta"<>0 AND "business_stock_movements"."delta" BETWEEN -1000000 AND 1000000),
	CONSTRAINT "business_stock_after" CHECK("business_stock_movements"."quantity_after" BETWEEN 0 AND 1000000)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `business_stock_request` ON `business_stock_movements` (`company_id`,`request_id`);--> statement-breakpoint
CREATE INDEX `business_stock_product` ON `business_stock_movements` (`company_id`,`product_id`,`created_at`);