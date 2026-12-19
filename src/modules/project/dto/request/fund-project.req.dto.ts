import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsNumber, IsOptional, IsPositive, IsString, MaxLength } from "class-validator";
import { ProjectFundingType } from "../../entity/enums/project-funding-type.enum";

export class FundProjectReqDto {
  @ApiProperty({ example: 500, description: "Contribution amount in rupees" })
  @IsNumber({}, { message: "amount must be a number" })
  @IsPositive({ message: "amount must be greater than zero" })
  amount: number;

  @ApiProperty({ enum: ProjectFundingType })
  @IsEnum(ProjectFundingType, { message: "fundingType must be COLLEGE_FUNDING or CROWDFUNDING" })
  fundingType: ProjectFundingType;

  @ApiPropertyOptional({ example: "Happy to support the prototype" })
  @IsOptional()
  @IsString({ message: "notes must be text" })
  notes?: string;

  @ApiPropertyOptional({ example: "CAMPUS_UPI" })
  @IsOptional()
  @IsString({ message: "paymentMethod must be text" })
  @MaxLength(50, { message: "paymentMethod must be at most 50 characters" })
  paymentMethod?: string;

  @ApiPropertyOptional({ example: "ORDER_1718000000000" })
  @IsOptional()
  @IsString({ message: "orderId must be text" })
  @MaxLength(100, { message: "orderId must be at most 100 characters" })
  orderId?: string;
}
