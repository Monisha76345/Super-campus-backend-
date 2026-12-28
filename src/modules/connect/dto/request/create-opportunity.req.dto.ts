import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsNotEmpty, IsOptional, IsString } from "class-validator";
import { OpportunityType } from "../../entity/enums/opportunity-type.enum";

export class CreateOpportunityReqDto {
  @ApiProperty({ description: "Position title" })
  @IsString({ message: "title must be text" })
  @IsNotEmpty({ message: "title is required" })
  title: string;

  @ApiProperty({ description: "Company / organization" })
  @IsString({ message: "company must be text" })
  @IsNotEmpty({ message: "company is required" })
  company: string;

  @ApiProperty({ enum: OpportunityType, description: "INTERNSHIP or JOB" })
  @IsEnum(OpportunityType, { message: "type must be INTERNSHIP or JOB" })
  @IsNotEmpty({ message: "type is required" })
  type: OpportunityType;

  @ApiProperty({ description: "Location / remote" })
  @IsString({ message: "location must be text" })
  @IsNotEmpty({ message: "location is required" })
  location: string;

  @ApiProperty({ description: "Responsibilities and full position details" })
  @IsString({ message: "description must be text" })
  @IsNotEmpty({ message: "description is required" })
  description: string;

  @ApiPropertyOptional({ description: "Skills, eligibility and duration" })
  @IsString({ message: "skillsAndEligibility must be text" })
  @IsOptional()
  skillsAndEligibility?: string;

  @ApiPropertyOptional({ description: "Salary / stipend (or explicitly unpaid)" })
  @IsString({ message: "stipendOrSalary must be text" })
  @IsOptional()
  stipendOrSalary?: string;

  @ApiPropertyOptional({ description: "Apply before (yyyy-MM-dd HH:mm or ISO)" })
  @IsString({ message: "deadline must be a date/time string" })
  @IsOptional()
  deadline?: string;

  @ApiPropertyOptional({ description: "Direct application link / email" })
  @IsString({ message: "applyUrl must be text" })
  @IsOptional()
  applyUrl?: string;
}
