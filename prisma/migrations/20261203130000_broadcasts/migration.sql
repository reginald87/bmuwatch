-- AlterTable
ALTER TABLE `AuditLog` MODIFY `action` ENUM('VIEWED', 'STATUS_CHANGED', 'ASSIGNED', 'RESPONDED', 'RESOLVED', 'CATEGORY_CHANGED', 'LOCATION_CHANGED', 'REPORTER_CHANGED', 'BROADCAST_SENT', 'BROADCAST_DELETED') NOT NULL;

-- CreateTable
CREATE TABLE `Broadcast` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `body` TEXT NOT NULL,
    `priority` ENUM('INFO', 'IMPORTANT', 'EMERGENCY') NOT NULL DEFAULT 'INFO',
    `audience` ENUM('EVERYONE', 'REPORTERS', 'ADMINS') NOT NULL DEFAULT 'EVERYONE',
    `publisherId` VARCHAR(191) NULL,
    `publishedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expiresAt` DATETIME(3) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Broadcast_isActive_publishedAt_idx`(`isActive`, `publishedAt`),
    INDEX `Broadcast_expiresAt_idx`(`expiresAt`),
    INDEX `Broadcast_publisherId_idx`(`publisherId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Broadcast` ADD CONSTRAINT `Broadcast_publisherId_fkey` FOREIGN KEY (`publisherId`) REFERENCES `AdminUser`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
