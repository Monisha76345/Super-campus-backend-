import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { FoodBusinessResDto } from "./food-business.res.dto";

export class FoodBusinessPageResDto {
  @ApiPropertyOptional()
  count?: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  next?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  previous?: string | null;

  @ApiProperty({ type: [FoodBusinessResDto] })
  results: FoodBusinessResDto[];
}
