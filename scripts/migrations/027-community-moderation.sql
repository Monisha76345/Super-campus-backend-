-- Adds moderation_reports (UGC reporting and admin review) and user_blocks (user-to-user blocking). Applies to every campus database (not global).

CREATE TABLE IF NOT EXISTS `moderation_reports` (
  `id` varchar(36) NOT NULL,
  `campusId` varchar(64) NOT NULL,
  `reporterId` varchar(36) NOT NULL,
  `targetType` enum('POST','COMMENT','STORY','CHAT_MESSAGE','CLUB','EVENT','OPPORTUNITY','MARKETPLACE_ITEM','PROJECT','USER') NOT NULL,
  `targetId` varchar(36) NOT NULL,
  `parentTargetId` varchar(36) NULL,
  `targetAuthorId` varchar(36) NULL,
  `reason` enum('SPAM','HARASSMENT','HATE_SPEECH','INAPPROPRIATE_CONTENT','MISINFORMATION','SCAM','PRIVACY_VIOLATION','OTHER') NOT NULL,
  `details` varchar(1000) NULL,
  `contentSnapshot` text NULL,
  `status` enum('PENDING','REVIEWING','ACTION_TAKEN','DISMISSED') NOT NULL DEFAULT 'PENDING',
  `actionTaken` enum('NONE','CONTENT_REMOVED','USER_SUSPENDED','WARNED') NOT NULL DEFAULT 'NONE',
  `reviewedBy` varchar(36) NULL,
  `reviewedAt` datetime(6) NULL,
  `resolutionNotes` varchar(500) NULL,
  `createdAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `createdBy` varchar(255) NULL,
  `updatedAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `updatedBy` varchar(255) NULL,
  `deletedAt` datetime(6) NULL,
  `deletedBy` varchar(255) NULL,
  PRIMARY KEY (`id`),
  KEY `ix_moderation_reports_campus_status_created` (`campusId`, `status`, `createdAt`),
  KEY `ix_moderation_reports_target` (`targetType`, `targetId`),
  KEY `ix_moderation_reports_reporter_target` (`reporterId`, `targetType`, `targetId`),
  KEY `ix_moderation_reports_targetAuthorId` (`targetAuthorId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_blocks` (
  `id` varchar(36) NOT NULL,
  `campusId` varchar(64) NOT NULL,
  `blockerId` varchar(36) NOT NULL,
  `blockedUserId` varchar(36) NOT NULL,
  `reason` varchar(255) NULL,
  `createdAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `createdBy` varchar(255) NULL,
  `updatedAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `updatedBy` varchar(255) NULL,
  `deletedAt` datetime(6) NULL,
  `deletedBy` varchar(255) NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_blocks_campus_blocker_blocked` (`campusId`, `blockerId`, `blockedUserId`),
  KEY `ix_user_blocks_blockerId` (`blockerId`),
  KEY `ix_user_blocks_blockedUserId` (`blockedUserId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ROLLBACK:
-- DROP TABLE IF EXISTS `user_blocks`;
-- DROP TABLE IF EXISTS `moderation_reports`;
