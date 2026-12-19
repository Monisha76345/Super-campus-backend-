import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from "class-validator";
import { FoodDeliveryType } from "../../entity/enums/food-delivery-type.enum";

export class FoodAddonReqDto {
  @ApiProperty()
  @IsInt({ message: "addon_id must be a whole number" })
  addon_id: number;

  @ApiProperty()
  @IsInt({ message: "addon_list_id must be a whole number" })
  addon_list_id: number;

  @ApiProperty()
  @IsString({ message: "addon_list_name must be text" })
  addon_list_name: string;
}

export class FoodOrderItemReqDto {
  @ApiProperty({ example: 501 })
  @IsInt({ message: "sku_id must be a whole number" })
  sku_id: number;

  @ApiProperty({ example: 1 })
  @IsInt({ message: "quantity must be a whole number" })
  @Min(1, { message: "quantity must be at least 1" })
  quantity: number;

  @ApiPropertyOptional({ type: [FoodAddonReqDto] })
  @IsOptional()
  @IsArray({ message: "addons must be a list" })
  @ValidateNested({ each: true, message: "each add-on must be a valid object" })
  @Type(() => FoodAddonReqDto)
  addons?: FoodAddonReqDto[];
}

export class UpdateFoodCartReqDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID(undefined, { message: "business_id must be a valid UUID" })
  business_id: string;

  @ApiProperty({ enum: FoodDeliveryType, default: FoodDeliveryType.SELF_PICK_UP })
  @IsEnum(FoodDeliveryType, { message: "delivery_type must be SELF_PICK_UP, DA_DELIVERY, or DINE_IN" })
  delivery_type: FoodDeliveryType = FoodDeliveryType.SELF_PICK_UP;

  @ApiProperty({ type: [FoodOrderItemReqDto] })
  @IsArray({ message: "order_items must be a list" })
  @ArrayMinSize(1, { message: "order_items must contain at least one item" })
  @ValidateNested({ each: true, message: "each order item must be a valid object" })
  @Type(() => FoodOrderItemReqDto)
  order_items: FoodOrderItemReqDto[];

  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID(undefined, { message: "delivery_address_id must be a valid UUID" })
  delivery_address_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: "customer_note must be text" })
  customer_note?: string;
}
