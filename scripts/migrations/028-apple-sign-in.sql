-- Adds appleSub to user for iOS Sign in with Apple account lookup. Applies to every configured namespace database.
ALTER TABLE `user`
  ADD COLUMN `appleSub` varchar(255) NULL AFTER `loginId`,
  ADD UNIQUE KEY `uq_user_appleSub` (`appleSub`);

-- ROLLBACK:
-- ALTER TABLE `user`
--   DROP INDEX `uq_user_appleSub`,
--   DROP COLUMN `appleSub`;
