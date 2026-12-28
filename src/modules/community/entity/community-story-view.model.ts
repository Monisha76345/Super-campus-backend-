import { Column, CreateDateColumn, Entity, Index, PrimaryColumn } from "typeorm";

@Entity({ name: "community_story_views" })
@Index("uq_community_story_views_storyId_viewerId", ["storyId", "viewerId"], { unique: true })
@Index("ix_community_story_views_viewerId", ["viewerId"])
export class CommunityStoryView {
  @PrimaryColumn({ type: "varchar", length: 36 })
  id: string;

  @Column({ type: "varchar", length: 36 })
  storyId: string;

  @Column({ type: "varchar", length: 36 })
  viewerId: string;

  @CreateDateColumn({ name: "viewedAt" })
  viewedAt: Date;

  @Column({ type: "datetime", precision: 6, nullable: true })
  likedAt: Date | null;
}
