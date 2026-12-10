CREATE TABLE `wa_log` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`invoice_id` text NOT NULL,
	`tenant_id` text,
	`stage` integer NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`status` text NOT NULL,
	`error` text DEFAULT '' NOT NULL,
	`at` text NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoice`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `wa_log_inv_stage` ON `wa_log` (`invoice_id`,`stage`);--> statement-breakpoint
ALTER TABLE `owner_settings` ADD `wa_auto` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `owner_settings` ADD `gowa_url` text;--> statement-breakpoint
ALTER TABLE `owner_settings` ADD `gowa_user` text;--> statement-breakpoint
ALTER TABLE `owner_settings` ADD `gowa_pass_enc` text;--> statement-breakpoint
ALTER TABLE `owner_settings` ADD `gowa_device` text;--> statement-breakpoint
ALTER TABLE `owner_settings` ADD `wa_stages` text;