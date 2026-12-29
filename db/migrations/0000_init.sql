CREATE TABLE `beer_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` integer NOT NULL,
	`cashier_id` integer NOT NULL,
	`customer_name` text,
	`total_birras` integer DEFAULT 0 NOT NULL,
	`remaining_birras` integer DEFAULT 0 NOT NULL,
	`payment_method` text NOT NULL,
	`total_paid_usd` real DEFAULT 0 NOT NULL,
	`total_paid_bs` real DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`closed_at` integer
);
--> statement-breakpoint
CREATE INDEX `idx_sessions_business` ON `beer_sessions` (`business_id`);--> statement-breakpoint
CREATE INDEX `idx_sessions_status` ON `beer_sessions` (`status`);--> statement-breakpoint
CREATE INDEX `idx_sessions_created` ON `beer_sessions` (`created_at`);--> statement-breakpoint
CREATE TABLE `businesses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`address` text,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `exchange_rates` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`rate_usd_to_bs` real NOT NULL,
	`source` text DEFAULT 'BCV' NOT NULL,
	`fetched_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`business_id` integer NOT NULL,
	`name` text NOT NULL,
	`unit_price_usd` real NOT NULL,
	`unit_price_bs` real NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` text NOT NULL,
	`type` text NOT NULL,
	`quantity` integer NOT NULL,
	`revenue_usd` real DEFAULT 0 NOT NULL,
	`revenue_bs` real DEFAULT 0 NOT NULL,
	`operator_id` integer NOT NULL,
	`device_type` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_transactions_session` ON `transactions` (`session_id`);--> statement-breakpoint
CREATE INDEX `idx_transactions_type` ON `transactions` (`type`);--> statement-breakpoint
CREATE INDEX `idx_transactions_created` ON `transactions` (`created_at`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`business_id` integer NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`role` text DEFAULT 'cashier' NOT NULL,
	`name` text NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`last_sign_in_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);