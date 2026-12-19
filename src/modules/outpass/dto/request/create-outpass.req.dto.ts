import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import { PassType } from "../../entity/enums/pass-type.enum";

export class CreateOutpassReqDto {
  @ApiProperty({ description: "Destination location", example: "Home visit" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  destination: string;

  @ApiProperty({ description: "Reason for leaving campus", example: "Attending sister's marriage" })
  @IsString()
  @IsNotEmpty()
  reason: string;

  @ApiProperty({ description: "Planned departure timestamp", example: "2026-10-17T09:25:00.000Z" })
  @IsDateString()
  @IsNotEmpty()
  departureTime: string;

  @ApiProperty({ description: "Planned return timestamp", example: "2026-10-31T09:25:00.000Z" })
  @IsDateString()
  @IsNotEmpty()
  returnTime: string;

  @ApiPropertyOptional({ description: "Hostel room number", example: "B-204" })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  roomNumber?: string;

  @ApiPropertyOptional({
    description:
      "Deprecated: ignored. Parent phone is taken from campus directory at create time.",
    example: "9876543210",
    deprecated: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(25)
  parentPhone?: string;

  @ApiPropertyOptional({ enum: PassType, description: "Pass type: OUTPASS (same day before 10 PM) or LEAVE", example: PassType.OUTPASS })
  @IsOptional()
  @IsEnum(PassType)
  passType?: PassType;
}
