import { ApiProperty } from "@nestjs/swagger";
import { IsArray, IsOptional, IsString, MaxLength } from "class-validator";

export class UpdateGroupChatReqDto {
  @ApiProperty({ description: "New group name", required: false, example: "Updated Study Group" })
  @IsOptional()
  @IsString({ message: "name must be text" })
  @MaxLength(100, { message: "name must be at most 100 characters" })
  name?: string;

  @ApiProperty({ description: "Group profile photo URL or key", required: false })
  @IsOptional()
  @IsString({ message: "photoKey must be text" })
  photoKey?: string;

  @ApiProperty({
    description: "User IDs to add to the group",
    required: false,
    example: ["22222222-2222-4222-8222-222222222222"],
  })
  @IsOptional()
  @IsArray({ message: "addMemberUserIds must be a list of user ids" })
  @IsString({ each: true, message: "each addMemberUserIds entry must be text" })
  addMemberUserIds?: string[];

  @ApiProperty({ description: "User ID to remove from group", required: false })
  @IsOptional()
  @IsString({ message: "removeUserId must be text" })
  removeUserId?: string;
}
