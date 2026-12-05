-- Hand-edited: IF EXISTS on the drop; unqualified column in the partial-index WHERE so it
-- matches the ON CONFLICT ... WHERE target used by actions/production.ts.
DROP INDEX IF EXISTS `prod_entry_uq`;--> statement-breakpoint
CREATE UNIQUE INDEX `prod_entry_with_op_uq` ON `production_entries` (`entry_date`,`worker_id`,`order_id`,`operation_id`) WHERE `operation_id` IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `prod_entry_no_op_uq` ON `production_entries` (`entry_date`,`worker_id`,`order_id`) WHERE `operation_id` IS NULL;
