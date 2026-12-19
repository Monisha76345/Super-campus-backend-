import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import { PassType } from "../../entity/enums/pass-type.enum";

export class CreateOutpassReqDto {
  @ApiProperty({ description: "Destination location", example: "Home visit" })
  @IsString({ message: "destination must be text" })
  @IsNotEmpty({ message: "destination is required" })
  @MaxLength(255, { message: "destination must be at most 255 characters" })
  destination: string;

  @ApiProperty({ description: "Reason for leaving campus", example: "Attending sister's marriage" })
  @IsString({ message: "reason must be text" })
  @IsNotEmpty({ message: "reason is required" })
  reason: string;

  @ApiProperty({ description: "Planned departure timestamp", example: "2026-10-17T09:25:00.000Z" })
  @IsDateString({}, { message: "departureTime must be a valid ISO date string" })
  @IsNotEmpty({ message: "departureTime is required" })
  departureTime: string;

  @ApiProperty({ description: "Planned return timestamp", example: "2026-10-31T09:25:00.000Z" })
  @IsDateString({}, { message: "returnTime must be a valid ISO date string" })
  @IsNotEmpty({ message: "returnTime is required" })
  returnTime: string;

  @ApiPropertyOptional({ description: "Hostel room number", example: "B-204" })
  @IsOptional()
  @IsString({ message: "roomNumber must be text" })
  @MaxLength(40, { message: "roomNumber must be at most 40 characters" })
  roomNumber?: string;

  @ApiPropertyOptional({
    description:
      "Deprecated: ignored. Parent phone is taken from campus directory at create time.",
    example: "9876543210",
    deprecated: true,
  })
  @IsOptional()
  @IsString({ message: "parentPhone must be text" })
  @MaxLength(25, { message: "parentPhone must be at most 25 characters" })
  parentPhone?: string;

  @ApiPropertyOptional({ enum: PassType, description: "Pass type: OUTPASS (same day before 10 PM) or LEAVE", example: PassType.OUTPASS })
  @IsOptional()
  @IsEnum(PassType, { message: "passType must be OUTPASS or LEAVE" })
  passType?: PassType;
}