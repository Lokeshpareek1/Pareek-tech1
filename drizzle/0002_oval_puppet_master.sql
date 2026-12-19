CREATE TABLE `visitor_accounts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email` varchar(320) NOT NULL,
	`password_hash` varchar(180) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `visitor_accounts_id` PRIMARY KEY(`id`),
	CONSTRAINT `visitor_accounts_email_unique` UNIQUE(`email`)
);
