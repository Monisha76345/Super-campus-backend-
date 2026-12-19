import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";
import { PROFILE_SKILL_MAX_LENGTH } from "../../constants/user.constants";

export class SkillItemReqDto {
  @ApiProperty({ example: "React" })
  @IsString({ message: "name must be text" })
  @MinLength(1, { message: "name is required" })
  @MaxLength(PROFILE_SKILL_MAX_LENGTH, { message: `name must be at most ${PROFILE_SKILL_MAX_LENGTH} characters` })
  name: string;
}
