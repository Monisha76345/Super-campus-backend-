import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsArray, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import { POST_CONTENT_MAX_LENGTH } from "../../constants/community.constants";
import { PostVisibility } from "../../entity/enums/post-visibility.enum";

export class CreatePostDto {
  @ApiProperty({ description: "Post content text", maxLength: POST_CONTENT_MAX_LENGTH })
  @IsString({ message: "content must be text" })
  @IsNotEmpty({ message: "content is required" })
  @MaxLength(POST_CONTENT_MAX_LENGTH, { message: `content must be at most ${POST_CONTENT_MAX_LENGTH} characters` })
  content: string;

  @ApiPropertyOptional({ description: "Array of image/video URLs", type: [String] })
  @IsArray({ message: "mediaUrls must be a list of URLs" })
  @IsOptional()
  @IsString({ each: true, message: "each mediaUrls entry must be text" })
  mediaUrls?: string[];

  @ApiPropertyOptional({ enum: PostVisibility, default: PostVisibility.CAMPUS })
  @IsEnum(PostVisibility, { message: "visibility must be ONLY_ME, CAMPUS or PUBLIC" })
  @IsOptional()
  visibility?: PostVisibility;
}
