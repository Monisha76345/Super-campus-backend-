import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { FoodRazorpayParamsResDto } from "./food-razorpay-params.res.dto";

export class FoodRazorpayCheckoutSessionResDto {
  @ApiProperty({ description: "One-time ticket for the hosted checkout page" })
  ticket: string;

  @ApiProperty({ description: "ChangePay order id" })
  orderId: string;

  @ApiProperty({ description: "Path of the hosted checkout page under the API prefix" })
  checkoutPath: string;

  @ApiPropertyOptional({ type: FoodRazorpayParamsResDto })
  params?: FoodRazorpayParamsResDto;
}
