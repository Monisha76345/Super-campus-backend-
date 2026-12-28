import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class FoodBusinessPaymentInfoResDto {
  @ApiPropertyOptional()
  can_pay_before_accept?: boolean;

  @ApiPropertyOptional({
    type: "object",
    additionalProperties: { type: "boolean" },
    description: "Pay-before-order flag per delivery type",
  })
  pay_before_order_v2?: Record<string, boolean>;
}

export class FoodBusinessResDto {
  @ApiProperty({ format: "uuid" })
  business_id: string;

  @ApiProperty()
  business_name: string;

  @ApiPropertyOptional()
  is_open?: boolean;

  @ApiPropertyOptional()
  base_type?: string;

  @ApiPropertyOptional()
  has_delivery?: boolean;

  @ApiPropertyOptional()
  has_self_pick_up?: boolean;

  @ApiPropertyOptional()
  has_dine_in?: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;

  @ApiPropertyOptional({ description: "ChangePay address object, passed through unchanged" })
  address?: unknown;

  @ApiPropertyOptional({ description: "ChangePay image list, passed through unchanged" })
  images?: unknown;

  @ApiPropertyOptional({ type: FoodBusinessPaymentInfoResDto })
  payment_info?: FoodBusinessPaymentInfoResDto;

  @ApiPropertyOptional()
  cod_only?: boolean;

  @ApiPropertyOptional()
  pay_via_credit_only?: boolean;
}
