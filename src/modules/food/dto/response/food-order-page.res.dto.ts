import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { FoodOrderResDto } from "./food-order.res.dto";

export class FoodOrderPageResDto {
  @ApiPropertyOptional()
  count?: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  next?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  previous?: string | null;

  @ApiProperty({ type: [FoodOrderResDto] })
  results: FoodOrderResDto[];
}
