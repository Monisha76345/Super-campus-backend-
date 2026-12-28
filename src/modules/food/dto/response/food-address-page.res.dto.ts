import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { FoodAddressResDto } from "./food-address.res.dto";

export class FoodAddressPageResDto {
  @ApiPropertyOptional()
  count?: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  next?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  previous?: string | null;

  @ApiProperty({ type: [FoodAddressResDto] })
  results: FoodAddressResDto[];
}
