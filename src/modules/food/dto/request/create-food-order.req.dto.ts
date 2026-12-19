import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from "class-validator";
import { FoodDeliveryType } from "../../entity/enums/food-delivery-type.enum";
import { FoodPaymentType } from "../../entity/enums/food-payment-type.enum";
import { FoodOrderItemReqDto } from "./update-cart.req.dto";

export class CreateFoodOrderReqDto {
  @ApiProperty({ format: "uuid" })
  @IsUUID(undefined, { message: "business_id must be a valid UUID" })
  business_id: string;

  @ApiProperty({
    format: "uuid",
    description: "Generate once per checkout attempt; reuse only for identical retries",
  })
  @IsUUID(undefined, { message: "checkout_id must be a valid UUID" })
  checkout_id: string;

  @ApiProperty({ enum: FoodDeliveryType, default: FoodDeliveryType.SELF_PICK_UP })
  @IsEnum(FoodDeliveryType, { message: "delivery_type must be SELF_PICK_UP, DA_DELIVERY, or DINE_IN" })
  delivery_type: FoodDeliveryType = FoodDeliveryType.SELF_PICK_UP;

  @ApiProperty({ enum: FoodPaymentType, default: FoodPaymentType.RAZORPAY })
  @IsEnum(FoodPaymentType, { message: "payment_type must be RAZORPAY or COD" })
  payment_type: FoodPaymentType = FoodPaymentType.RAZORPAY;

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

  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: "promo_code must be text" })
  promo_code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: "table_number must be text" })
  table_number?: string;
}
