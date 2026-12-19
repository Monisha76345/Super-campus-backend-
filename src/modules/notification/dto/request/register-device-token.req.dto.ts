import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import { DevicePlatform } from "../../entity/enums/device-platform.enum";
import { DEVICE_TOKEN_MAX_LENGTH, DEVICE_TOKEN_MIN_LENGTH } from "../../constants/notification.constants";

export class RegisterDeviceTokenReqDto {
  @ApiProperty({ description: "Expo push token", example: "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]" })
  @IsString({ message: "token must be text" })
  @MinLength(DEVICE_TOKEN_MIN_LENGTH, { message: `token must be at least ${DEVICE_TOKEN_MIN_LENGTH} characters` })
  @MaxLength(DEVICE_TOKEN_MAX_LENGTH, { message: `token must be at most ${DEVICE_TOKEN_MAX_LENGTH} characters` })
  token: string;

  @ApiPropertyOptional({ enum: DevicePlatform, default: DevicePlatform.UNKNOWN })
  @IsOptional()
  @IsIn(Object.values(DevicePlatform), { message: "platform must be IOS, ANDROID, WEB or UNKNOWN" })
  platform?: DevicePlatform;
}
