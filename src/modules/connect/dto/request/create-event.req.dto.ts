import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsNotEmpty, IsNumber, IsOptional, IsString } from "class-validator";

export class CreateEventReqDto {
  @ApiProperty({ description: "Title of the campus event" })
  @IsString({ message: "title must be text" })
  @IsNotEmpty({ message: "title is required" })
  title: string;

  @ApiProperty({ description: "Event description and participation details" })
  @IsString({ message: "description must be text" })
  @IsNotEmpty({ message: "description is required" })
  description: string;

  @ApiProperty({ description: "Venue / Hall / Auditorium / Link" })
  @IsString({ message: "venue must be text" })
  @IsNotEmpty({ message: "venue is required" })
  venue: string;

  @ApiProperty({ description: "Start time (yyyy-MM-dd HH:mm or ISO)" })
  @IsString({ message: "startsAt must be a date/time string" })
  @IsNotEmpty({ message: "startsAt is required" })
  startsAt: string;

  @ApiProperty({ description: "End time (yyyy-MM-dd HH:mm or ISO)" })
  @IsString({ message: "endsAt must be a date/time string" })
  @IsNotEmpty({ message: "endsAt is required" })
  endsAt: string;

  @ApiPropertyOptional({ description: "Maximum capacity (optional)" })
  @IsNumber({}, { message: "capacity must be a number" })
  @IsOptional()
  capacity?: number;

  @ApiPropertyOptional({ description: "Google Forms / Sheets URL for participant registrations" })
  @IsString({ message: "googleFormsUrl must be text" })
  @IsOptional()
  googleFormsUrl?: string;

  @ApiPropertyOptional({
    description: "MinIO storage key for the event poster (from document-uploader)",
    example: "nmit/connect/event-banner/abc.jpg",
  })
  @IsString({ message: "bannerKey must be text" })
  @IsOptional()
  bannerKey?: string;
}
