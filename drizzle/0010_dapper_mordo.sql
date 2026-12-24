CREATE TABLE `onboarding_progress` (
	`user_id` text NOT NULL,
	`track` text NOT NULL,
	`version` integer NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`step` text DEFAULT 'welcome' NOT NULL,
	`checklist_hidden` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `track`, `version`)
);
