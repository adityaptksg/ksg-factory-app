PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_line_balance_operations` (
	`id` text PRIMARY KEY NOT NULL,
	`sheet_id` text NOT NULL,
	`seq` integer DEFAULT 1 NOT NULL,
	`name` text NOT NULL,
	`machine_type` text DEFAULT 'SINGLE_NEEDLE' NOT NULL,
	`seconds_per_piece` real DEFAULT 0 NOT NULL,
	`operators` integer DEFAULT 1 NOT NULL,
	`notes` text,
	FOREIGN KEY (`sheet_id`) REFERENCES `line_balance_sheets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_line_balance_operations`("id", "sheet_id", "seq", "name", "machine_type", "seconds_per_piece", "operators", "notes") SELECT "id", "sheet_id", "seq", "name", "machine_type", "seconds_per_piece", "operators", "notes" FROM `line_balance_operations`;--> statement-breakpoint
DROP TABLE `line_balance_operations`;--> statement-breakpoint
ALTER TABLE `__new_line_balance_operations` RENAME TO `line_balance_operations`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `lbo_sheet_idx` ON `line_balance_operations` (`sheet_id`,`seq`);--> statement-breakpoint
-- Convert any existing Indonesian codes to the new English codes (enums are plain TEXT in SQLite).
UPDATE "line_balance_operations" SET "machine_type" = 'SINGLE_NEEDLE' WHERE "machine_type" = 'JARUM_1';--> statement-breakpoint
UPDATE "machines" SET "type" = 'SINGLE_NEEDLE' WHERE "type" = 'JARUM_1';--> statement-breakpoint
UPDATE "line_balance_operations" SET "machine_type" = 'DOUBLE_NEEDLE' WHERE "machine_type" = 'JARUM_2';--> statement-breakpoint
UPDATE "machines" SET "type" = 'DOUBLE_NEEDLE' WHERE "type" = 'JARUM_2';--> statement-breakpoint
UPDATE "line_balance_operations" SET "machine_type" = 'OVERLOCK' WHERE "machine_type" = 'OBRAS';--> statement-breakpoint
UPDATE "machines" SET "type" = 'OVERLOCK' WHERE "type" = 'OBRAS';--> statement-breakpoint
UPDATE "line_balance_operations" SET "machine_type" = 'BUTTONHOLE' WHERE "machine_type" = 'KLITIK';--> statement-breakpoint
UPDATE "machines" SET "type" = 'BUTTONHOLE' WHERE "type" = 'KLITIK';--> statement-breakpoint
UPDATE "line_balance_operations" SET "machine_type" = 'OTHER' WHERE "machine_type" = 'LAINNYA';--> statement-breakpoint
UPDATE "machines" SET "type" = 'OTHER' WHERE "type" = 'LAINNYA';--> statement-breakpoint
UPDATE "workers" SET "section" = 'GENERAL' WHERE "section" = 'UMUM';
