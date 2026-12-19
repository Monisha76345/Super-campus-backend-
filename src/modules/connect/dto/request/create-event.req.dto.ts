import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsNotEmpty, IsNumber, IsOptional, IsString } from "class-validator";

export class CreateEventReqDto {
  @ApiProperty({ description: "Title of the campus event" })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ description: "Event description and participation details" })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({ description: "Venue / Hall / Auditorium / Link" })
  @IsString()
  @IsNotEmpty()
  venue: string;

  @ApiProperty({ description: "Start time (yyyy-MM-dd HH:mm or ISO)" })
  @IsString()
  @IsNotEmpty()
  startsAt: string;

  @ApiProperty({ description: "End time (yyyy-MM-dd HH:mm or ISO)" })
  @IsString()
  @IsNotEmpty()
  endsAt: string;

  @ApiPropertyOptional({ description: "Maximum capacity (optional)" })
  @IsNumber()
  @IsOptional()
  capacity?: number;

  @ApiPropertyOptional({ description: "Google Forms / Sheets URL for participant registrations" })
  @IsString()
  @IsOptional()
  googleFormsUrl?: string;

  @ApiPropertyOptional({
    description: "MinIO storage key for the event poster (from document-uploader)",
    example: "nmit/connect/event-banner/abc.jpg",
  })
  @IsString()
  @IsOptional()
  bannerKey?: string;
}
