import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class RegisterDeviceTokenReqDto {
  @ApiProperty({ description: "Expo push token", example: "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]" })
  @IsString({ message: "token must be text" })
  @MinLength(10, { message: "token is too short" })
  @MaxLength(512, { message: "token must be at most 512 characters" })
  token: string;

  @ApiPropertyOptional({ enum: ["IOS", "ANDROID", "WEB", "UNKNOWN"], default: "UNKNOWN" })
  @IsOptional()
  @IsIn(["IOS", "ANDROID", "WEB", "UNKNOWN"], { message: "platform must be IOS, ANDROID, WEB, or UNKNOWN" })
  platform?: "IOS" | "ANDROID" | "WEB" | "UNKNOWN";
}