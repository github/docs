ALTER TABLE `workspace_payments` MODIFY COLUMN `kind` enum('session','order','day_pass','offer','rounding') NOT NULL;--> statement-breakpoint
UPDATE `workspace_spaces` SET `nameAr` = 'كلاس روم صغيرة — الدور الثاني', `nameEn` = 'Small classroom — Floor 2' WHERE `code` = 'room_small';--> statement-breakpoint
UPDATE `workspace_spaces` SET `nameAr` = 'كلاس روم متوسطة — الدور الثاني', `nameEn` = 'Medium classroom — Floor 2' WHERE `code` = 'room_medium';--> statement-breakpoint
UPDATE `workspace_spaces` SET `nameAr` = 'كلاس روم كبيرة — الدور الثاني', `nameEn` = 'Large classroom — Floor 2' WHERE `code` = 'room_large';--> statement-breakpoint
UPDATE `workspace_spaces` SET `active` = 0 WHERE `code` = 'classroom';
