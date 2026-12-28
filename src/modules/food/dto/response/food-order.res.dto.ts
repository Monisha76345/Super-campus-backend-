import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { FoodCartItemResDto } from "./food-cart.res.dto";
import { FoodRazorpayParamsResDto } from "./food-razorpay-params.res.dto";

export class FoodOrderPaymentInfoResDto {
  @ApiPropertyOptional({ description: "ChangePay payment status, SUCCESS once paid" })
  status?: string;

  @ApiPropertyOptional()
  payment_type?: string;

  @ApiPropertyOptional({ description: "Amount in paise" })
  amount?: number;

  @ApiPropertyOptional({ type: FoodRazorpayParamsResDto })
  razorpay_params?: FoodRazorpayParamsResDto;
}

export class FoodOrderResDto {
  @ApiProperty()
  order_id: string;

  @ApiPropertyOptional({ format: "uuid" })
  business_id?: string;

  @ApiPropertyOptional()
  business_name?: string;

  @ApiPropertyOptional()
  order_short_number?: string;

  @ApiPropertyOptional()
  order_status?: string;

  @ApiPropertyOptional({ description: "Amount in paise" })
  order_total?: number;

  @ApiPropertyOptional()
  delivery_type?: string;

  @ApiPropertyOptional({ type: [FoodCartItemResDto] })
  order_items?: FoodCartItemResDto[];

  @ApiPropertyOptional({ type: FoodOrderPaymentInfoResDto })
  payment_info?: FoodOrderPaymentInfoResDto;
}
