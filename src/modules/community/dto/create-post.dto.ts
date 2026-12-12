import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsArray, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import { PostVisibility } from "../entity/community-post.model";

export class CreatePostDto {
  @ApiProperty({ description: "Post content text", maxLength: 2000 })
  @IsString({ message: "content must be text" })
  @IsNotEmpty({ message: "content is required" })
  @MaxLength(2000, { message: "content must be at most 2000 characters" })
  content: string;

  @ApiPropertyOptional({ description: "Array of image/video URLs", type: [String] })
  @IsArray({ message: "mediaUrls must be an array" })
  @IsOptional()
  @IsString({ each: true, message: "each media URL must be text" })
  mediaUrls?: string[];

  @ApiPropertyOptional({ enum: PostVisibility, default: PostVisibility.CAMPUS })
  @IsEnum(PostVisibility, { message: "visibility must be a valid post visibility" })
  @IsOptional()
  visibility?: PostVisibility;
}