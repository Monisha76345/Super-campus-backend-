-- Adds story likes: a like count on community_stories and a like timestamp on each viewer's community_story_views row. Applies to every campus database (not global).

ALTER TABLE `community_stories`
  ADD COLUMN `likeCount` int NOT NULL DEFAULT 0 AFTER `viewCount`;

ALTER TABLE `community_story_views`
  ADD COLUMN `likedAt` datetime(6) NULL AFTER `viewedAt`;

-- ROLLBACK:
-- ALTER TABLE `community_story_views` DROP COLUMN `likedAt`;
-- ALTER TABLE `community_stories` DROP COLUMN `likeCount`;
