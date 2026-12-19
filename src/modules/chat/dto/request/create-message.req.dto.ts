import { ApiProperty } from "@nestjs/swagger";
import { IsOptional, IsString, MaxLength } from "class-validator";

export class CreateMessageReqDto {
  @ApiProperty({ description: "Message content (up to 2000 characters)", example: "Hello! Are you at the lab?", required: false })
  @IsString({ message: "content must be text" })
  @IsOptional()
  @MaxLength(2000, { message: "content must be at most 2000 characters" })
  content?: string;

  @ApiProperty({ description: "Optional media URL for image/video attachments", required: false })
  @IsString({ message: "mediaUrl must be text" })
  @IsOptional()
  mediaUrl?: string;

  @ApiProperty({ description: "Attachment media type: IMAGE or VIDEO", required: false })
  @IsString({ message: "mediaType must be text" })
  @IsOptional()
  mediaType?: string;
}
