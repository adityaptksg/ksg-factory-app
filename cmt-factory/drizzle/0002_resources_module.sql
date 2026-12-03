PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_machines` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`status` text DEFAULT 'WORKING' NOT NULL,
	`assigned_worker_id` text,
	`location` text,
	`purchased_at` text,
	`last_service_at` text,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`assigned_worker_id`) REFERENCES `workers`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_machines`("id", "code", "name", "type", "status", "assigned_worker_id", "location", "purchased_at", "last_service_at", "notes", "created_at", "updated_at") SELECT "id", "code", "name", "type", "status", NULL, "location", "purchased_at", "last_service_at", "notes", "created_at", "updated_at" FROM `machines`;--> statement-breakpoint
DROP TABLE `machines`;--> statement-breakpoint
ALTER TABLE `__new_machines` RENAME TO `machines`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `machines_code_unique` ON `machines` (`code`);--> statement-breakpoint
CREATE INDEX `machines_status_idx` ON `machines` (`status`);--> statement-breakpoint
CREATE INDEX `machines_assigned_worker_idx` ON `machines` (`assigned_worker_id`);--> statement-breakpoint
ALTER TABLE `buyers` ADD `default_cmt_rate` real;--> statement-breakpoint
ALTER TABLE `workers` ADD `skill` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `workers` ADD `wage_type` text DEFAULT 'DAILY' NOT NULL;--> statement-breakpoint
ALTER TABLE `workers` ADD `wage_rate` real DEFAULT 0 NOT NULL;--> statement-breakpoint
-- Hand-added: the copy above originally selected assigned_worker_id from the old table (column did not exist yet).
-- Convert values to the new enum sets. Removed codes with no English equivalent in the new set
-- (DOUBLE_NEEDLE, BARTACK, STEAM, OTHER) had no rows when this was written.
UPDATE "machines" SET "status" = 'WORKING' WHERE "status" IN ('ACTIVE', 'IDLE');--> statement-breakpoint
UPDATE "machines" SET "type" = 'COVERSTITCH' WHERE "type" = 'OVERDECK';--> statement-breakpoint
UPDATE "line_balance_operations" SET "machine_type" = 'COVERSTITCH' WHERE "machine_type" = 'OVERDECK';
