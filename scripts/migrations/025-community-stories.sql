-- Adds community_stories (24-hour photo/video stories) and community_story_views (who saw each story). Applies to every campus database (not global).

CREATE TABLE IF NOT EXISTS `community_stories` (
  `id` varchar(36) NOT NULL,
  `campusId` varchar(64) NOT NULL,
  `authorId` varchar(36) NOT NULL,
  `authorName` varchar(255) NOT NULL,
  `authorHandle` varchar(255) NULL,
  `authorAvatar` text NULL COMMENT 'Profile photo storage key of the author when the story was posted',
  `mediaUrl` text NOT NULL,
  `mediaType` enum('IMAGE','VIDEO') NOT NULL,
  `caption` varchar(500) NULL,
  `visibility` enum('ONLY_ME','CAMPUS','PUBLIC') NOT NULL DEFAULT 'CAMPUS',
  `expiresAt` datetime NOT NULL,
  `viewCount` int NOT NULL DEFAULT 0,
  `createdAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `createdBy` varchar(255) NULL,
  `updatedAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `updatedBy` varchar(255) NULL,
  `deletedAt` datetime(6) NULL,
  `deletedBy` varchar(255) NULL,
  PRIMARY KEY (`id`),
  KEY `ix_community_stories_expiresAt` (`expiresAt`),
  KEY `ix_community_stories_authorId_expiresAt` (`authorId`, `expiresAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `community_story_views` (
  `id` varchar(36) NOT NULL,
  `storyId` varchar(36) NOT NULL,
  `viewerId` varchar(36) NOT NULL,
  `viewedAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_community_story_views_storyId_viewerId` (`storyId`, `viewerId`),
  KEY `ix_community_story_views_viewerId` (`viewerId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ROLLBACK:
-- DROP TABLE IF EXISTS `community_story_views`;
-- DROP TABLE IF EXISTS `community_stories`;
