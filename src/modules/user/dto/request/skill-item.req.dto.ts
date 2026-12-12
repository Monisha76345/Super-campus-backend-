import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";

export class SkillItemReqDto {
  @ApiProperty({ example: "React" })
  @IsString({ message: "name must be text" })
  @MinLength(1, { message: "name is required" })
  @MaxLength(40, { message: "name must be at most 40 characters" })
  name: string;
}