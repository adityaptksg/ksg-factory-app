DROP INDEX `lbs_order_idx`;--> statement-breakpoint
ALTER TABLE `line_balance_sheets` ADD `efficiency_factor` real DEFAULT 0.7 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `lbs_order_uq` ON `line_balance_sheets` (`order_id`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`buyer_id` text NOT NULL,
	`po_number` text NOT NULL,
	`style_code` text,
	`description` text,
	`quantity` integer DEFAULT 0 NOT NULL,
	`cmt_rate` real,
	`currency` text DEFAULT 'IDR' NOT NULL,
	`order_date` integer NOT NULL,
	`deadline` integer,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`cutting_status` text DEFAULT 'PENDING' NOT NULL,
	`stitching_status` text DEFAULT 'PENDING' NOT NULL,
	`delivery_status` text DEFAULT 'PENDING' NOT NULL,
	`is_fabric_received` integer DEFAULT false NOT NULL,
	`fabric_received_meters` real DEFAULT 0 NOT NULL,
	`delivered_qty` integer DEFAULT 0 NOT NULL,
	`notes` text,
	`created_by` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`buyer_id`) REFERENCES `buyers`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_orders`("id", "buyer_id", "po_number", "style_code", "description", "quantity", "cmt_rate", "currency", "order_date", "deadline", "status", "cutting_status", "stitching_status", "delivery_status", "is_fabric_received", "fabric_received_meters", "delivered_qty", "notes", "created_by", "created_at", "updated_at") SELECT "id", "buyer_id", "po_number", "style_code", "description", "quantity", "cmt_rate", "currency", "order_date", "deadline", "status", "cutting_status", "stitching_status", "delivery_status", 0, "fabric_received_meters", "delivered_qty", "notes", "created_by", "created_at", "updated_at" FROM `orders`;--> statement-breakpoint
DROP TABLE `orders`;--> statement-breakpoint
ALTER TABLE `__new_orders` RENAME TO `orders`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `orders_buyer_po_uq` ON `orders` (`buyer_id`,`po_number`);--> statement-breakpoint
CREATE INDEX `orders_status_idx` ON `orders` (`status`);--> statement-breakpoint
CREATE INDEX `orders_deadline_idx` ON `orders` (`deadline`);--> statement-breakpoint
-- Hand-edited: the orders copy above originally selected is_fabric_received from the old table (column did not exist yet); now 0.
-- Hand-edited: drizzle-kit drops ON DELETE for ADD COLUMN ... REFERENCES in SQLite; restored to match the schema.
ALTER TABLE `line_balance_operations` ADD `worker_id` text REFERENCES workers(id) ON DELETE set null;--> statement-breakpoint
-- Hand-added: carry existing data onto the new columns before 0004 drops the old ones.
UPDATE `line_balance_sheets` SET `efficiency_factor` = `efficiency_pct` / 100.0 WHERE `efficiency_pct` > 0 AND `efficiency_pct` <= 100;--> statement-breakpoint
UPDATE `orders` SET `status` = 'PENDING' WHERE `status` IN ('DRAFT', 'CONFIRMED', 'CANCELLED');--> statement-breakpoint
UPDATE `orders` SET `status` = 'STITCHING' WHERE `status` = 'IN_PRODUCTION';--> statement-breakpoint
UPDATE `orders` SET `status` = 'DELIVERED' WHERE `status` = 'COMPLETED';