-- Migration 023: Account deletion reason fields (soft-delete now, hard-delete after 30 days)
ALTER TABLE `user`
  ADD COLUMN `deletionReason` varchar(100) NULL AFTER `lastLoggedIn`,
  ADD COLUMN `deletionReasonDetail` varchar(500) NULL AFTER `deletionReason`;
