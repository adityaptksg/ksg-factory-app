CREATE TABLE `factory_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`latitude` real,
	`longitude` real,
	`radius_meters` integer DEFAULT 150 NOT NULL,
	`shift_start` text DEFAULT '08:00' NOT NULL,
	`late_grace_minutes` integer DEFAULT 15 NOT NULL,
	`updated_by` text,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `leave_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`worker_id` text NOT NULL,
	`leave_type` text NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`reason` text NOT NULL,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`decided_by` text,
	`decided_at` integer,
	`decision_note` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`worker_id`) REFERENCES `workers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`decided_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `leave_requests_worker_idx` ON `leave_requests` (`worker_id`,`start_date`);--> statement-breakpoint
CREATE INDEX `leave_requests_status_idx` ON `leave_requests` (`status`);--> statement-breakpoint
CREATE TABLE `time_punches` (
	`id` text PRIMARY KEY NOT NULL,
	`work_date` text NOT NULL,
	`worker_id` text NOT NULL,
	`clock_in_at` integer NOT NULL,
	`clock_in_lat` real NOT NULL,
	`clock_in_lng` real NOT NULL,
	`clock_in_accuracy` real,
	`clock_in_distance` real NOT NULL,
	`clock_out_at` integer,
	`clock_out_lat` real,
	`clock_out_lng` real,
	`clock_out_accuracy` real,
	`clock_out_distance` real,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`worker_id`) REFERENCES `workers`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `time_punch_uq` ON `time_punches` (`work_date`,`worker_id`);--> statement-breakpoint
-- Hand-edited: drizzle-kit drops ON DELETE for ADD COLUMN ... REFERENCES in SQLite; restored to match the schema.
ALTER TABLE `user` ADD `worker_id` text REFERENCES workers(id) ON DELETE set null;--> statement-breakpoint
CREATE UNIQUE INDEX `user_worker_id_unique` ON `user` (`worker_id`);