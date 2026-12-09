-- Official parent / guardian phone on campus directory (source of truth for outpass SMS)

ALTER TABLE `campus_directory`
  ADD COLUMN `parentPhone` varchar(25) NULL AFTER `mobile`;
