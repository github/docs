CREATE TABLE `workspace_bookings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`spaceCode` varchar(64) NOT NULL DEFAULT 'classroom',
	`startsAt` timestamp NOT NULL,
	`endsAt` timestamp NOT NULL,
	`status` enum('booked','cancelled') NOT NULL DEFAULT 'booked',
	`note` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workspace_bookings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_menu_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(64) NOT NULL,
	`categoryCode` varchar(64) NOT NULL,
	`nameAr` varchar(180) NOT NULL,
	`nameEn` varchar(180) NOT NULL,
	`price` decimal(10,2) NOT NULL,
	`active` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workspace_menu_items_id` PRIMARY KEY(`id`),
	CONSTRAINT `workspace_menu_items_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `workspace_orders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`sessionId` int,
	`status` enum('new','preparing','ready','delivered','cancelled') NOT NULL DEFAULT 'new',
	`itemCount` int NOT NULL,
	`total` decimal(10,2) NOT NULL,
	`itemsJson` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workspace_orders_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`sessionId` int,
	`orderId` int,
	`kind` enum('session','order','day_pass','offer') NOT NULL,
	`method` enum('cash','wallet','gateway') NOT NULL,
	`status` enum('pending','paid','failed','refunded') NOT NULL DEFAULT 'pending',
	`amount` decimal(10,2) NOT NULL,
	`senderPhone` varchar(32),
	`reference` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workspace_payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`spaceCode` varchar(64) NOT NULL,
	`openedAt` timestamp NOT NULL DEFAULT (now()),
	`closedAt` timestamp,
	`billedMinutes` int,
	`amount` decimal(10,2),
	`status` enum('active','closed','cancelled') NOT NULL DEFAULT 'active',
	CONSTRAINT `workspace_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_spaces` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(64) NOT NULL,
	`nameAr` varchar(160) NOT NULL,
	`nameEn` varchar(160) NOT NULL,
	`kind` enum('floor','room','classroom') NOT NULL,
	`active` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workspace_spaces_id` PRIMARY KEY(`id`),
	CONSTRAINT `workspace_spaces_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `workspace_bookings` ADD CONSTRAINT `workspace_bookings_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `workspace_orders` ADD CONSTRAINT `workspace_orders_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `workspace_orders` ADD CONSTRAINT `workspace_orders_sessionId_workspace_sessions_id_fk` FOREIGN KEY (`sessionId`) REFERENCES `workspace_sessions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `workspace_payments` ADD CONSTRAINT `workspace_payments_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `workspace_payments` ADD CONSTRAINT `workspace_payments_sessionId_workspace_sessions_id_fk` FOREIGN KEY (`sessionId`) REFERENCES `workspace_sessions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `workspace_payments` ADD CONSTRAINT `workspace_payments_orderId_workspace_orders_id_fk` FOREIGN KEY (`orderId`) REFERENCES `workspace_orders`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `workspace_sessions` ADD CONSTRAINT `workspace_sessions_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;