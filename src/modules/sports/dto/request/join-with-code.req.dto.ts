import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString } from "class-validator";

export class JoinWithCodeDto {
  @ApiProperty({ example: "BADM-4821", description: "6 to 12 alphanumeric code" })
  @IsNotEmpty({ message: "inviteCode is required" })
  @IsString({ message: "inviteCode must be text" })
  inviteCode: string;
}
