export class StoryViewerResDto {
  userId: string;
  name: string;
  handle: string | null;
  /** Profile photo storage key, or null. */
  photoKey: string | null;
  viewedAt: string;
  hasLiked: boolean;
}
