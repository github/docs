CREATE TABLE `workspace_checkouts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`barcode` varchar(96) NOT NULL,
	`total` decimal(10,2) NOT NULL,
	`itemsJson` text NOT NULL,
	`status` enum('awaiting_cash','paid','cancelled') NOT NULL DEFAULT 'awaiting_cash',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`paidAt` timestamp,
	CONSTRAINT `workspace_checkouts_id` PRIMARY KEY(`id`),
	CONSTRAINT `workspace_checkouts_barcode_unique` UNIQUE(`barcode`)
);
--> statement-breakpoint
CREATE TABLE `workspace_day_passes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`checkoutId` int,
	`spaceCode` varchar(64) NOT NULL,
	`customerType` enum('student','non_student') NOT NULL,
	`serviceDate` varchar(10) NOT NULL,
	`amount` decimal(10,2) NOT NULL,
	`status` enum('awaiting_cash','active','cancelled','expired') NOT NULL DEFAULT 'awaiting_cash',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workspace_day_passes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `workspace_payments` ADD `checkoutId` int;--> statement-breakpoint
ALTER TABLE `workspace_checkouts` ADD CONSTRAINT `workspace_checkouts_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `workspace_day_passes` ADD CONSTRAINT `workspace_day_passes_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `workspace_day_passes` ADD CONSTRAINT `workspace_day_passes_checkoutId_workspace_checkouts_id_fk` FOREIGN KEY (`checkoutId`) REFERENCES `workspace_checkouts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `workspace_payments` ADD CONSTRAINT `workspace_payments_checkoutId_workspace_checkouts_id_fk` FOREIGN KEY (`checkoutId`) REFERENCES `workspace_checkouts`(`id`) ON DELETE no action ON UPDATE no action;