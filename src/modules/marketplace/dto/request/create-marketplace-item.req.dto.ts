import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from "class-validator";
import { MarketplaceCategory } from "../../entity/enums/marketplace-category.enum";
import { MarketplaceCondition } from "../../entity/enums/marketplace-condition.enum";

export class CreateMarketplaceItemReqDto {
  @ApiProperty({ example: "Data structures textbook", maxLength: 255 })
  @IsNotEmpty({ message: "title is required" })
  @IsString({ message: "title must be text" })
  @MaxLength(255, { message: "title must be at most 255 characters" })
  title: string;

  @ApiProperty({ example: "3rd semester VTU syllabus, gently used, no torn pages." })
  @IsNotEmpty({ message: "description is required" })
  @IsString({ message: "description must be text" })
  description: string;

  @ApiProperty({ example: 250 })
  @IsNumber({}, { message: "price must be a number" })
  @Min(0, { message: "price must be zero or more" })
  price: number;

  @ApiPropertyOptional({
    enum: MarketplaceCondition,
    default: MarketplaceCondition.GOOD,
  })
  @IsOptional()
  @IsEnum(MarketplaceCondition, { message: "condition must be new, like new, good, fair, or poor" })
  condition?: MarketplaceCondition;

  @ApiPropertyOptional({
    enum: MarketplaceCategory,
    default: MarketplaceCategory.UNCATEGORIZED,
  })
  @IsOptional()
  @IsEnum(MarketplaceCategory, { message: "category must be one of the listed marketplace categories" })
  category?: MarketplaceCategory;

  @ApiPropertyOptional({
    type: [String],
    example: ["https://example.com/photos/item1.jpg"],
    description: "Up to 4 photo URLs",
  })
  @IsOptional()
  @IsArray({ message: "images must be a list of photo URLs" })
  @IsString({ each: true, message: "each image must be a URL string" })
  images?: string[];

  @ApiPropertyOptional({ example: "+91 9876543210", description: "Seller contact phone or WhatsApp" })
  @IsOptional()
  @IsString({ message: "contactPhone must be text" })
  contactPhone?: string;

  @ApiPropertyOptional({ example: "student@campus.edu", description: "Seller contact email" })
  @IsOptional()
  @IsString({ message: "contactEmail must be text" })
  contactEmail?: string;

  @ApiPropertyOptional({ example: "BUY_SELL", enum: ["CAMPUS_STORE", "BUY_SELL"] })
  @IsOptional()
  @IsString({ message: "listingType must be text" })
  listingType?: string;
}
