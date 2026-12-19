import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import { MarketplaceStatus } from "../../entity/enums/marketplace-status.enum";

export class UpdateItemStatusReqDto {
  @ApiProperty({
    enum: MarketplaceStatus,
    example: MarketplaceStatus.APPROVED,
    description: "New status for the marketplace item",
  })
  @IsNotEmpty({ message: "status is required" })
  @IsEnum(MarketplaceStatus, { message: "status must be PENDING_APPROVAL, APPROVED, REJECTED, or SOLD" })
  status: MarketplaceStatus;

  @ApiPropertyOptional({
    example: "Item does not comply with campus safety guidelines",
    maxLength: 255,
  })
  @IsOptional()
  @IsString({ message: "rejectionReason must be text" })
  @MaxLength(255, { message: "rejectionReason must be at most 255 characters" })
  rejectionReason?: string;
}
