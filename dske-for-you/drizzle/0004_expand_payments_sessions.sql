CREATE TABLE `workspace_alerts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`kind` varchar(64) NOT NULL,
	`severity` enum('info','warn','critical') NOT NULL DEFAULT 'info',
	`payloadJson` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`acknowledgedAt` timestamp,
	`acknowledgedById` int,
	CONSTRAINT `workspace_alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_customers` (
	`userId` int NOT NULL,
	`checkinId` varchar(36) NOT NULL,
	`phone` varchar(20),
	`whatsapp` varchar(20),
	`studentStatus` enum('none','pending','verified') NOT NULL DEFAULT 'none',
	`deletedAt` timestamp,
	`deletedReason` varchar(200),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workspace_customers_userId` PRIMARY KEY(`userId`),
	CONSTRAINT `workspace_customers_checkinId_unique` UNIQUE(`checkinId`)
);
--> statement-breakpoint
CREATE TABLE `workspace_settings` (
	`key` varchar(64) NOT NULL,
	`value` varchar(255) NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`updatedById` int,
	CONSTRAINT `workspace_settings_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
ALTER TABLE `workspace_checkouts` MODIFY COLUMN `status` enum('awaiting_cash','paid','cancelled','awaiting_transfer','transfer_submitted','expired') NOT NULL DEFAULT 'awaiting_cash';--> statement-breakpoint
ALTER TABLE `workspace_payments` MODIFY COLUMN `method` enum('cash','wallet','gateway','unassigned') NOT NULL DEFAULT 'unassigned';--> statement-breakpoint
ALTER TABLE `workspace_checkouts` ADD `method` enum('cash','wallet') DEFAULT 'cash' NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace_checkouts` ADD `tokenHash` char(64);--> statement-breakpoint
ALTER TABLE `workspace_checkouts` ADD `expiresAt` timestamp;--> statement-breakpoint
ALTER TABLE `workspace_checkouts` ADD `paidById` int;--> statement-breakpoint
ALTER TABLE `workspace_checkouts` ADD `receivedAmount` decimal(10,2);--> statement-breakpoint
ALTER TABLE `workspace_checkouts` ADD `walletReceiver` varchar(20);--> statement-breakpoint
ALTER TABLE `workspace_checkouts` ADD `senderPhone` varchar(20);--> statement-breakpoint
ALTER TABLE `workspace_checkouts` ADD `transferRef` varchar(64);--> statement-breakpoint
ALTER TABLE `workspace_checkouts` ADD `transferRefKey` varchar(100);--> statement-breakpoint
ALTER TABLE `workspace_checkouts` ADD `submittedAt` timestamp;--> statement-breakpoint
ALTER TABLE `workspace_payments` ADD `paidAt` timestamp;--> statement-breakpoint
ALTER TABLE `workspace_sessions` ADD `customerType` enum('student','non_student');--> statement-breakpoint
ALTER TABLE `workspace_sessions` ADD `serviceDate` varchar(10);--> statement-breakpoint
ALTER TABLE `workspace_sessions` ADD `closeReason` enum('customer','staff','closing_time','stale');--> statement-breakpoint
ALTER TABLE `workspace_sessions` ADD `openedById` int;--> statement-breakpoint
ALTER TABLE `workspace_sessions` ADD `activeUserId` int GENERATED ALWAYS AS ((case when `status` = 'active' then `userId` else null end)) STORED;--> statement-breakpoint
ALTER TABLE `workspace_spaces` ADD `capacity` int;--> statement-breakpoint
ALTER TABLE `workspace_checkouts` ADD CONSTRAINT `workspace_checkouts_transferRefKey_unique` UNIQUE(`transferRefKey`);--> statement-breakpoint
ALTER TABLE `workspace_sessions` ADD CONSTRAINT `workspace_sessions_one_active` UNIQUE(`activeUserId`);--> statement-breakpoint
ALTER TABLE `workspace_customers` ADD CONSTRAINT `workspace_customers_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `workspace_alerts_ack_created` ON `workspace_alerts` (`acknowledgedAt`,`createdAt`);--> statement-breakpoint
CREATE INDEX `workspace_bookings_space_start` ON `workspace_bookings` (`spaceCode`,`startsAt`);--> statement-breakpoint
CREATE INDEX `workspace_checkouts_status_expires` ON `workspace_checkouts` (`status`,`expiresAt`);--> statement-breakpoint
CREATE INDEX `workspace_orders_status_created` ON `workspace_orders` (`status`,`createdAt`);--> statement-breakpoint
CREATE INDEX `workspace_payments_user_status` ON `workspace_payments` (`userId`,`status`);--> statement-breakpoint
CREATE INDEX `workspace_payments_paid_at` ON `workspace_payments` (`status`,`paidAt`);--> statement-breakpoint
CREATE INDEX `workspace_sessions_space_status` ON `workspace_sessions` (`spaceCode`,`status`);--> statement-breakpoint
CREATE INDEX `workspace_sessions_user_date` ON `workspace_sessions` (`userId`,`serviceDate`);