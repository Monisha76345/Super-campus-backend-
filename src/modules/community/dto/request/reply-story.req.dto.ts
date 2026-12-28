import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";
import { STORY_REPLY_MAX_LENGTH } from "../../constants/community.constants";

export class ReplyStoryReqDto {
  @ApiProperty({ description: "Message sent to the story author as a direct message", maxLength: STORY_REPLY_MAX_LENGTH })
  @IsString({ message: "message must be text" })
  @IsNotEmpty({ message: "message is required" })
  @MaxLength(STORY_REPLY_MAX_LENGTH, { message: `message must be at most ${STORY_REPLY_MAX_LENGTH} characters` })
  message: string;
}
