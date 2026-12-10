CREATE TABLE `categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`icon` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_slug_unique` ON `categories` (`slug`);--> statement-breakpoint
CREATE TABLE `coupons` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`discountType` text NOT NULL,
	`discountValue` integer NOT NULL,
	`minOrderInr` integer NOT NULL,
	`maxDiscountInr` integer NOT NULL,
	`isActive` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `coupons_code_unique` ON `coupons` (`code`);--> statement-breakpoint
CREATE TABLE `orderItems` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`orderId` integer NOT NULL,
	`variantId` integer NOT NULL,
	`productNameSnapshot` text NOT NULL,
	`packSizeSnapshot` text NOT NULL,
	`quantity` integer NOT NULL,
	`unitPriceInr` integer NOT NULL,
	FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`variantId`) REFERENCES `productVariants`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`orderNumber` text NOT NULL,
	`customerName` text NOT NULL,
	`customerPhone` text NOT NULL,
	`customerEmail` text NOT NULL,
	`addressLine` text NOT NULL,
	`locality` text NOT NULL,
	`pincode` text NOT NULL,
	`deliverySlot` text NOT NULL,
	`subtotalInr` integer NOT NULL,
	`discountInr` integer DEFAULT 0 NOT NULL,
	`deliveryFeeInr` integer DEFAULT 0 NOT NULL,
	`totalInr` integer NOT NULL,
	`couponCode` text,
	`status` text NOT NULL,
	`createdAt` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `orders_orderNumber_unique` ON `orders` (`orderNumber`);--> statement-breakpoint
CREATE TABLE `productVariants` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`productId` integer NOT NULL,
	`packSize` text NOT NULL,
	`sku` text NOT NULL,
	`mrpInr` integer NOT NULL,
	`sellingPriceInr` integer NOT NULL,
	`stockQuantity` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `productVariants_sku_unique` ON `productVariants` (`sku`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`categoryId` integer NOT NULL,
	`name` text NOT NULL,
	`brand` text NOT NULL,
	`description` text,
	`dietaryType` text NOT NULL,
	`isOrganic` integer DEFAULT 0 NOT NULL,
	`imageUrl` text,
	`isActive` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`categoryId`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action
);
