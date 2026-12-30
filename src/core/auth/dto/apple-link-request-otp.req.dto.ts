import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsString, MinLength } from "class-validator";
import { OAUTH_TOKEN_MIN_LENGTH } from "../constants/auth.constants";

export class AppleLinkRequestOtpReqDto {
  @ApiProperty({ description: "Short-lived token returned by /auth/apple when the Apple ID must be linked." })
  @IsString({ message: "linkToken must be text" })
  @MinLength(OAUTH_TOKEN_MIN_LENGTH, { message: "linkToken is invalid" })
  linkToken: string;

  @ApiProperty({
    example: "1nt22ad015.druva@nmit.ac.in",
    description: "Institutional @nmit.ac.in or @nitte.edu.in email address.",
  })
  @IsEmail({}, { message: "collegeEmail must be a valid email address" })
  collegeEmail: string;
}
