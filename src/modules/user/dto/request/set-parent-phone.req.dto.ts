import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";
import { PARENT_PHONE_MAX_LENGTH } from "../../constants/user.constants";

export class SetParentPhoneReqDto {
  @ApiProperty({
    description: "Official parent / guardian mobile for outpass SMS alerts",
    example: "9876543210",
  })
  @IsString({ message: "parentPhone must be text" })
  @IsNotEmpty({ message: "parentPhone is required" })
  @MaxLength(PARENT_PHONE_MAX_LENGTH, { message: `parentPhone must be at most ${PARENT_PHONE_MAX_LENGTH} characters` })
  parentPhone: string;
}
