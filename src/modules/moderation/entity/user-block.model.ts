import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import { BaseCamelCase } from "src/core/models/base.model";

@Entity({ name: "user_blocks" })
@Index("uq_user_blocks_campus_blocker_blocked", ["campusId", "blockerId", "blockedUserId"], { unique: true })
@Index("ix_user_blocks_blockerId", ["blockerId"])
@Index("ix_user_blocks_blockedUserId", ["blockedUserId"])
export class UserBlock extends BaseCamelCase {
  @PrimaryColumn({ type: "varchar", length: 36 })
  id: string;

  @Column({ type: "varchar", length: 64 })
  campusId: string;

  @Column({ type: "varchar", length: 36 })
  blockerId: string;

  @Column({ type: "varchar", length: 36 })
  blockedUserId: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  reason: string | null;
}
