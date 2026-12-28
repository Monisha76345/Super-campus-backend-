import { ApiProperty } from "@nestjs/swagger";
import { IsString, MinLength } from "class-validator";
import { PASSWORD_MIN_LENGTH } from "../constants/auth.constants";

export class SetPasswordReqDto {
  @ApiProperty()
  @IsString({ message: "activationToken must be text" })
  activationToken: string;

  @ApiProperty({ minLength: PASSWORD_MIN_LENGTH })
  @IsString({ message: "password must be text" })
  @MinLength(PASSWORD_MIN_LENGTH, { message: `password must be at least ${PASSWORD_MIN_LENGTH} characters` })
  password: string;
}
