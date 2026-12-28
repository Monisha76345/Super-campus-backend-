import { ApiPropertyOptional } from "@nestjs/swagger";

export class FoodRazorpayPrefillResDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  contact?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  email?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  name?: string | null;
}

export class FoodRazorpayParamsResDto {
  @ApiPropertyOptional({ description: "Razorpay public key" })
  key?: string;

  @ApiPropertyOptional({ description: "Amount in paise" })
  amount?: number;

  @ApiPropertyOptional()
  name?: string;

  @ApiPropertyOptional({ description: "Razorpay gateway order id" })
  order_id?: string;

  @ApiPropertyOptional()
  timeout?: number;

  @ApiPropertyOptional()
  currency?: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiPropertyOptional({ type: FoodRazorpayPrefillResDto })
  prefill?: FoodRazorpayPrefillResDto;
}
