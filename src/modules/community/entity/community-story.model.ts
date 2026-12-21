import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import { BaseCamelCase } from "src/core/models/base.model";
import { PostVisibility } from "./enums/post-visibility.enum";
import { StoryMediaType } from "./enums/story-media-type.enum";

@Entity({ name: "community_stories" })
@Index("ix_community_stories_expiresAt", ["expiresAt"])
@Index("ix_community_stories_authorId_expiresAt", ["authorId", "expiresAt"])
export class CommunityStory extends BaseCamelCase {
  @PrimaryColumn({ type: "varchar", length: 36 })
  id: string;

  @Column({ type: "varchar", length: 64 })
  campusId: string;

  @Column({ type: "varchar", length: 36 })
  authorId: string;

  @Column({ type: "varchar", length: 255 })
  authorName: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  authorHandle: string | null;

  /** Profile photo storage key of the author when the story was posted. */
  @Column({ type: "text", nullable: true })
  authorAvatar: string | null;

  @Column({ type: "text" })
  mediaUrl: string;

  @Column({ type: "enum", enum: StoryMediaType })
  mediaType: StoryMediaType;

  @Column({ type: "varchar", length: 500, nullable: true })
  caption: string | null;

  @Column({
    type: "enum",
    enum: PostVisibility,
    default: PostVisibility.CAMPUS,
  })
  visibility: PostVisibility;

  @Column({ type: "datetime" })
  expiresAt: Date;

  @Column({ type: "int", default: 0 })
  viewCount: number;

  @Column({ type: "int", default: 0 })
  likeCount: number;
}
