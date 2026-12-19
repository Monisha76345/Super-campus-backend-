import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

/**
 * Other ChangePay SKU fields are kept: the app searches every field of a SKU for an image URL,
 * so dropping unknown keys would lose product images.
 */
export class FoodSkuResDto {
  [providerField: string]: unknown;

  @ApiProperty()
  sku_id: number;

  @ApiPropertyOptional()
  sku_code?: string;

  @ApiPropertyOptional({ description: "Price in paise" })
  base_price?: number;

  @ApiPropertyOptional({ description: "Price in paise before discount" })
  original_price?: number;

  @ApiPropertyOptional()
  is_active?: boolean;

  @ApiPropertyOptional()
  in_stock?: boolean;

  @ApiPropertyOptional({ description: "ChangePay image list, passed through unchanged" })
  images?: unknown;

  @ApiPropertyOptional({ description: "ChangePay image list, passed through unchanged" })
  product_images?: unknown;

  @ApiPropertyOptional({ type: String, nullable: true })
  image_url?: string | null;

  @ApiPropertyOptional({ description: "ChangePay image, passed through unchanged" })
  image?: unknown;
}

/**
 * Other ChangePay product fields are kept: the app searches product fields for an image URL,
 * so dropping unknown keys would lose product images.
 */
export class FoodProductResDto {
  [providerField: string]: unknown;

  @ApiProperty()
  product_id: number;

  @ApiProperty()
  product_name: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  product_description?: string | null;

  @ApiPropertyOptional()
  is_active?: boolean;

  @ApiPropertyOptional()
  in_stock?: boolean;

  @ApiPropertyOptional()
  is_available?: boolean;

  @ApiPropertyOptional({ type: [FoodSkuResDto] })
  skus?: FoodSkuResDto[];

  @ApiPropertyOptional({ description: "ChangePay image list, passed through unchanged" })
  images?: unknown;

  @ApiPropertyOptional({ description: "ChangePay image list, passed through unchanged" })
  product_images?: unknown;

  @ApiPropertyOptional({ type: String, nullable: true })
  image_url?: string | null;

  @ApiPropertyOptional({ description: "ChangePay image, passed through unchanged" })
  image?: unknown;

  @ApiPropertyOptional({ description: "ChangePay thumbnail, passed through unchanged" })
  thumbnail?: unknown;
}
