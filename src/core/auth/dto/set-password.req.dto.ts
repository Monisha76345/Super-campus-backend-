import { ApiProperty } from "@nestjs/swagger";
import { IsString, MinLength } from "class-validator";

export class SetPasswordReqDto {
  @ApiProperty()
  @IsString({ message: "activationToken must be text" })
  activationToken: string;

  @ApiProperty({ minLength: 8 })
  @IsString({ message: "password must be text" })
  @MinLength(8, { message: "password must be at least 8 characters" })
  password: string;
}
