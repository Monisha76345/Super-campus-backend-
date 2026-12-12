import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";

export class AddCommentDto {
  @ApiProperty({ description: "Comment body text", maxLength: 1000 })
  @IsString({ message: "content must be text" })
  @IsNotEmpty({ message: "content is required" })
  @MaxLength(1000, { message: "content must be at most 1000 characters" })
  content: string;
}