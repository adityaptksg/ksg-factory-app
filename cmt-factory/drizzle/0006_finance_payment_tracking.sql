ALTER TABLE `invoices` ADD `payment_notes` text;--> statement-breakpoint
ALTER TABLE `payroll_items` ADD `is_paid` integer DEFAULT false NOT NULL;