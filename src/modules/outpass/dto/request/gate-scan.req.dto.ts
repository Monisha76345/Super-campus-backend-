import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsNotEmpty, IsOptional, IsString } from "class-validator";
import { GateScanType } from "../../entity/enums/gate-scan-type.enum";

export class GateScanReqDto {
  @ApiProperty({
    description: "QR code token presented by the student (only a valid QR token is accepted)",
    example: "outpass-token-verified-8891",
  })
  @IsString({ message: "qrToken must be text" })
  @IsNotEmpty({ message: "qrToken is required" })
  qrToken: string;

  @ApiPropertyOptional({
    description: "Optional explicit scan type: 'EXIT' or 'ENTRY'. Auto-detected if omitted.",
    enum: GateScanType,
    example: GateScanType.EXIT,
  })
  @IsOptional()
  @IsEnum(GateScanType, { message: "scanType must be EXIT or ENTRY" })
  scanType?: GateScanType;
}
