import { ApiProperty } from "@nestjs/swagger";
import { ArrayMinSize, IsArray, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";

export class CreateGroupChatReqDto {
  @ApiProperty({ description: "Group name / title", example: "Study Group CSE" })
  @IsString({ message: "name must be text" })
  @IsNotEmpty({ message: "name is required" })
  @MaxLength(100, { message: "name must be at most 100 characters" })
  name: string;

  @ApiProperty({ description: "Optional group profile photo key or URL", required: false })
  @IsString({ message: "photoKey must be text" })
  @IsOptional()
  photoKey?: string;

  @ApiProperty({
    description: "Array of participant User IDs to add to the group",
    example: ["22222222-2222-4222-8222-222222222222"],
  })
  @IsArray({ message: "memberUserIds must be a list of user ids" })
  @ArrayMinSize(1, { message: "memberUserIds must contain at least 1 user id" })
  @IsString({ each: true, message: "each memberUserIds entry must be text" })
  memberUserIds: string[];
}
