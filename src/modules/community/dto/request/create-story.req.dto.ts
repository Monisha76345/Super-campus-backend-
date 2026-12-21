import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import { STORY_CAPTION_MAX_LENGTH } from "../../constants/community.constants";
import { PostVisibility } from "../../entity/enums/post-visibility.enum";
import { StoryMediaType } from "../../entity/enums/story-media-type.enum";

export class CreateStoryReqDto {
  @ApiProperty({ description: "Uploaded photo or video URL" })
  @IsString({ message: "mediaUrl must be text" })
  @IsNotEmpty({ message: "mediaUrl is required" })
  mediaUrl: string;

  @ApiProperty({ enum: StoryMediaType })
  @IsEnum(StoryMediaType, { message: "mediaType must be IMAGE or VIDEO" })
  mediaType: StoryMediaType;

  @ApiPropertyOptional({ description: "Optional caption shown over the story", maxLength: STORY_CAPTION_MAX_LENGTH })
  @IsOptional()
  @IsString({ message: "caption must be text" })
  @MaxLength(STORY_CAPTION_MAX_LENGTH, { message: `caption must be at most ${STORY_CAPTION_MAX_LENGTH} characters` })
  caption?: string;

  @ApiPropertyOptional({ enum: PostVisibility, default: PostVisibility.CAMPUS })
  @IsOptional()
  @IsEnum(PostVisibility, { message: "visibility must be ONLY_ME, CAMPUS or PUBLIC" })
  visibility?: PostVisibility;
}
