import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";

export class CreateClubAchievementDto {
  @ApiProperty({ description: "Achievement title", example: "National Collegiate Champion" })
  @IsString({ message: "achievement title must be text" })
  @IsNotEmpty({ message: "achievement title is required" })
  title: string;

  @ApiPropertyOptional({ description: "Short description / summary", example: "Won 1st prize in All-India Robotics Cup" })
  @IsOptional()
  @IsString({ message: "achievement description must be text" })
  description?: string;

  @ApiPropertyOptional({ description: "Badge text", example: "1st Place 🏆" })
  @IsOptional()
  @IsString({ message: "achievement badgeText must be text" })
  badgeText?: string;

  @ApiPropertyOptional({ description: "Date or year", example: "2026" })
  @IsOptional()
  @IsString({ message: "achievement date must be text" })
  date?: string;
}

export class CreateClubReqDto {
  @ApiProperty({ description: "Club name", example: "Google Developer Student Club" })
  @IsString({ message: "name must be text" })
  @IsNotEmpty({ message: "name is required" })
  @MaxLength(150, { message: "name must be at most 150 characters" })
  name: string;

  @ApiProperty({ description: "Category", example: "Technical" })
  @IsString({ message: "category must be text" })
  @IsNotEmpty({ message: "category is required" })
  @MaxLength(80, { message: "category must be at most 80 characters" })
  category: string;

  @ApiProperty({ description: "Description", example: "Club for software developers, AI enthusiasts, and competitive programmers." })
  @IsString({ message: "description must be text" })
  @IsNotEmpty({ message: "description is required" })
  description: string;

  @ApiPropertyOptional({ description: "Detailed club overview, mission, and activities" })
  @IsOptional()
  @IsString({ message: "overview must be text" })
  overview?: string;

  @ApiPropertyOptional({ description: "Initial club achievements and accolades (text or list)" })
  @IsOptional()
  achievements?: CreateClubAchievementDto[] | string;

  @ApiPropertyOptional({ description: "Lead person full name", example: "Aryan Deshmukh" })
  @IsOptional()
  @IsString({ message: "leadName must be text" })
  @MaxLength(255, { message: "leadName must be at most 255 characters" })
  leadName?: string;

  @ApiPropertyOptional({ description: "Meeting schedule", example: "Wednesdays & Saturdays · 5:00 PM" })
  @IsOptional()
  @IsString({ message: "meetingSchedule must be text" })
  @MaxLength(255, { message: "meetingSchedule must be at most 255 characters" })
  meetingSchedule?: string;

  @ApiPropertyOptional({ description: "Room or venue", example: "CS Seminar Hall 2, Block 2" })
  @IsOptional()
  @IsString({ message: "roomOrVenue must be text" })
  @MaxLength(255, { message: "roomOrVenue must be at most 255 characters" })
  roomOrVenue?: string;

  @ApiPropertyOptional({ description: "Official contact email", example: "gdsc@nmit.ac.in" })
  @IsOptional()
  @IsString({ message: "contactEmail must be text" })
  @MaxLength(255, { message: "contactEmail must be at most 255 characters" })
  contactEmail?: string;

  @ApiPropertyOptional({ description: "Banner key or identifier", example: "gdsc-banner" })
  @IsOptional()
  @IsString({ message: "bannerKey must be text" })
  @MaxLength(100, { message: "bannerKey must be at most 100 characters" })
  bannerKey?: string;
}
