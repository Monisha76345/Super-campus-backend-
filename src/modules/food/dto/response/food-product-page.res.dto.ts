import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { FoodProductResDto } from "./food-product.res.dto";

export class FoodProductPageResDto {
  @ApiPropertyOptional()
  count?: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  next?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  previous?: string | null;

  @ApiProperty({ type: [FoodProductResDto] })
  results: FoodProductResDto[];
}
