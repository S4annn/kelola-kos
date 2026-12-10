CREATE TABLE `account` (
	`userId` text NOT NULL,
	`type` text NOT NULL,
	`provider` text NOT NULL,
	`providerAccountId` text NOT NULL,
	`refresh_token` text,
	`access_token` text,
	`expires_at` integer,
	`token_type` text,
	`scope` text,
	`id_token` text,
	`session_state` text,
	PRIMARY KEY(`provider`, `providerAccountId`),
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `activity` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`actor_id` text,
	`actor_name` text DEFAULT '' NOT NULL,
	`role` text NOT NULL,
	`action` text NOT NULL,
	`summary` text NOT NULL,
	`entity` text,
	`entity_id` text,
	`amount` integer,
	`at` text NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `activity_prop_idx` ON `activity` (`property_id`,`at`);--> statement-breakpoint
CREATE TABLE `alert` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`key` text NOT NULL,
	`kind` text NOT NULL,
	`severity` text NOT NULL,
	`title` text NOT NULL,
	`detail` text DEFAULT '' NOT NULL,
	`href` text,
	`amount` integer,
	`created_at` text NOT NULL,
	`reviewed_at` text,
	`reviewed_by` text,
	`emailed_at` text,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `alert_key_uq` ON `alert` (`property_id`,`key`);--> statement-breakpoint
CREATE TABLE `booking` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`type_id` text,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`move_in` text NOT NULL,
	`months` integer DEFAULT 1 NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`dp_amount` integer DEFAULT 0 NOT NULL,
	`dp_paid` integer DEFAULT 0 NOT NULL,
	`dp_ref` text,
	`token` text NOT NULL,
	`tenant_id` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `booking_token_unique` ON `booking` (`token`);--> statement-breakpoint
CREATE INDEX `booking_prop_idx` ON `booking` (`property_id`);--> statement-breakpoint
CREATE TABLE `contract` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`tenant_id` text NOT NULL,
	`room_id` text NOT NULL,
	`start` text NOT NULL,
	`months` integer DEFAULT 1 NOT NULL,
	`price` integer NOT NULL,
	`deposit` integer DEFAULT 0 NOT NULL,
	`due_day` integer NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`deposit_held` integer DEFAULT 0 NOT NULL,
	`end_date` text,
	`notice_date` text,
	`checkout` text,
	`notice_request` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tenant_id`) REFERENCES `tenant`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`room_id`) REFERENCES `room`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `contract_prop_idx` ON `contract` (`property_id`);--> statement-breakpoint
CREATE TABLE `expense` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`date` text NOT NULL,
	`category` text NOT NULL,
	`amount` integer NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`ticket_id` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `expense_prop_idx` ON `expense` (`property_id`,`date`);--> statement-breakpoint
CREATE TABLE `gateway_order` (
	`order_id` text PRIMARY KEY NOT NULL,
	`kind` text DEFAULT 'invoice' NOT NULL,
	`invoice_id` text,
	`booking_id` text,
	`user_id` text,
	`plan_tier` text,
	`plan_months` integer,
	`property_id` text,
	`amount` integer NOT NULL,
	`fee` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`redirect_url` text,
	`created_at` text NOT NULL,
	`updated_at` text,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `handover` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`staff_user_id` text NOT NULL,
	`amount` integer NOT NULL,
	`payment_ids` text NOT NULL,
	`received_by` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `invoice` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`contract_id` text NOT NULL,
	`tenant_id` text NOT NULL,
	`room_id` text NOT NULL,
	`no` text NOT NULL,
	`type` text NOT NULL,
	`period_start` text DEFAULT '' NOT NULL,
	`period_end` text DEFAULT '' NOT NULL,
	`due` text NOT NULL,
	`items` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`void_reason` text,
	`waived` integer DEFAULT false NOT NULL,
	`pay_token` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invoice_pay_token_unique` ON `invoice` (`pay_token`);--> statement-breakpoint
CREATE INDEX `invoice_prop_idx` ON `invoice` (`property_id`,`due`);--> statement-breakpoint
CREATE TABLE `member` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`email` text NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`user_id` text,
	`perms` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `member_uq` ON `member` (`property_id`,`email`);--> statement-breakpoint
CREATE TABLE `meter` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`room_id` text NOT NULL,
	`contract_id` text NOT NULL,
	`kind` text NOT NULL,
	`start` real NOT NULL,
	`end` real NOT NULL,
	`rate` integer NOT NULL,
	`amount` integer NOT NULL,
	`date` text NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `notice` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`date` text NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `owner_settings` (
	`user_id` text PRIMARY KEY NOT NULL,
	`active_property_id` text,
	`templates` text,
	`midtrans_server_key_enc` text,
	`midtrans_client_key` text,
	`midtrans_production` integer DEFAULT false NOT NULL,
	`midtrans_fee_to_tenant` integer DEFAULT false NOT NULL,
	`plan` text DEFAULT 'gratis' NOT NULL,
	`plan_until` text,
	`trial_until` text,
	`digest_email` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `payment` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`tenant_id` text NOT NULL,
	`no` text NOT NULL,
	`amount` integer NOT NULL,
	`date` text NOT NULL,
	`method` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`alloc` text NOT NULL,
	`status` text DEFAULT 'ok' NOT NULL,
	`reverse_reason` text,
	`gateway_ref` text,
	`gateway_fee` integer DEFAULT 0 NOT NULL,
	`receipt_code` text NOT NULL,
	`recorded_by` text,
	`handover_id` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payment_gateway_ref_unique` ON `payment` (`gateway_ref`);--> statement-breakpoint
CREATE UNIQUE INDEX `payment_receipt_code_unique` ON `payment` (`receipt_code`);--> statement-breakpoint
CREATE INDEX `payment_prop_idx` ON `payment` (`property_id`);--> statement-breakpoint
CREATE TABLE `property` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`name` text NOT NULL,
	`address` text DEFAULT '' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`gender` text DEFAULT 'campur' NOT NULL,
	`due_mode` text DEFAULT 'move_in' NOT NULL,
	`due_day` integer DEFAULT 5 NOT NULL,
	`grace_days` integer DEFAULT 3 NOT NULL,
	`late_type` text DEFAULT 'none' NOT NULL,
	`late_value` integer DEFAULT 0 NOT NULL,
	`late_cap` integer DEFAULT 0 NOT NULL,
	`bank` text DEFAULT '' NOT NULL,
	`elec_rate` integer DEFAULT 1500 NOT NULL,
	`water_rate` integer DEFAULT 0 NOT NULL,
	`notice_rule` integer DEFAULT true NOT NULL,
	`rules` text DEFAULT '' NOT NULL,
	`slug` text,
	`is_public` integer DEFAULT false NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`dp_amount` integer DEFAULT 0 NOT NULL,
	`demo` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `property_slug_unique` ON `property` (`slug`);--> statement-breakpoint
CREATE INDEX `property_owner_idx` ON `property` (`owner_id`);--> statement-breakpoint
CREATE TABLE `room_type` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`name` text NOT NULL,
	`price` integer NOT NULL,
	`deposit` integer DEFAULT 0 NOT NULL,
	`p3` integer DEFAULT 0 NOT NULL,
	`p6` integer DEFAULT 0 NOT NULL,
	`p12` integer DEFAULT 0 NOT NULL,
	`facilities` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `room` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`type_id` text,
	`number` text NOT NULL,
	`floor` integer DEFAULT 1 NOT NULL,
	`status` text DEFAULT 'vacant' NOT NULL,
	`price_override` integer DEFAULT 0 NOT NULL,
	`status_since` text,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`type_id`) REFERENCES `room_type`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `room_number_uq` ON `room` (`property_id`,`number`);--> statement-breakpoint
CREATE TABLE `session` (
	`sessionToken` text PRIMARY KEY NOT NULL,
	`userId` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `tenant` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`name` text NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`job` text DEFAULT '' NOT NULL,
	`origin` text DEFAULT '' NOT NULL,
	`plate` text DEFAULT '' NOT NULL,
	`em_name` text DEFAULT '' NOT NULL,
	`em_phone` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`portal_token` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tenant_portal_token_unique` ON `tenant` (`portal_token`);--> statement-breakpoint
CREATE INDEX `tenant_prop_idx` ON `tenant` (`property_id`);--> statement-breakpoint
CREATE TABLE `ticket` (
	`id` text PRIMARY KEY NOT NULL,
	`property_id` text NOT NULL,
	`room_id` text,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`urgency` text DEFAULT 'normal' NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`cost` integer DEFAULT 0 NOT NULL,
	`expense_id` text,
	`source` text DEFAULT 'owner' NOT NULL,
	`tenant_id` text,
	`log` text NOT NULL,
	`created_at` text NOT NULL,
	`done_at` text,
	FOREIGN KEY (`property_id`) REFERENCES `property`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text,
	`email` text,
	`emailVerified` integer,
	`image` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE TABLE `verificationToken` (
	`identifier` text NOT NULL,
	`token` text NOT NULL,
	`expires` integer NOT NULL,
	PRIMARY KEY(`identifier`, `token`)
);
