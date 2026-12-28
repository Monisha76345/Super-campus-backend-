import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class FoodCartItemResDto {
  @ApiProperty()
  sku_id: number;

  @ApiProperty()
  quantity: number;

  @ApiPropertyOptional({ description: "Price in paise" })
  unit_price?: number;

  @ApiPropertyOptional()
  product_name?: string;
}

export class FoodCartResDto {
  @ApiPropertyOptional()
  cart_id?: string;

  @ApiPropertyOptional({ format: "uuid" })
  business_id?: string;

  @ApiPropertyOptional({ type: [FoodCartItemResDto] })
  cart_items?: FoodCartItemResDto[];

  @ApiPropertyOptional({ description: "Amounts in paise" })
  item_total?: number;

  @ApiPropertyOptional()
  other_charges?: number;

  @ApiPropertyOptional()
  delivery_charges?: number;

  @ApiPropertyOptional()
  offer_discount?: number;

  @ApiPropertyOptional()
  product_discount?: number;

  @ApiPropertyOptional()
  platform_charge?: number;

  @ApiPropertyOptional()
  order_total?: number;

  @ApiPropertyOptional({
    type: "array",
    items: { type: "object" },
    description: "ChangePay pricing warnings, passed through unchanged",
  })
  errors?: unknown[];
}
