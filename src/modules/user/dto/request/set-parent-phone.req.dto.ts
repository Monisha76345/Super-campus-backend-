import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";

export class SetParentPhoneReqDto {
  @ApiProperty({
    description: "Official parent / guardian mobile for outpass SMS alerts",
    example: "9876543210",
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(25)
  parentPhone: string;
}
