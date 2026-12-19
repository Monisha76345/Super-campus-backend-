import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";
import { COMMENT_CONTENT_MAX_LENGTH } from "../../constants/community.constants";

export class AddCommentDto {
  @ApiProperty({ description: "Comment body text", maxLength: COMMENT_CONTENT_MAX_LENGTH })
  @IsString({ message: "content must be text" })
  @IsNotEmpty({ message: "content is required" })
  @MaxLength(COMMENT_CONTENT_MAX_LENGTH, { message: `content must be at most ${COMMENT_CONTENT_MAX_LENGTH} characters` })
  content: string;
}
