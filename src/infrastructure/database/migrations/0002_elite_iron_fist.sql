ALTER TABLE `participants` ADD `edit_token` text;--> statement-breakpoint
UPDATE `participants` SET `edit_token` = lower(hex(randomblob(16))) WHERE `edit_token` IS NULL;--> statement-breakpoint
CREATE INDEX `participants_edit_token_idx` ON `participants` (`edit_token`);