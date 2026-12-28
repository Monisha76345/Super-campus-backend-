import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsOptional, IsString } from "class-validator";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { MarketplaceCategory } from "../../entity/enums/marketplace-category.enum";
import { MarketplaceCondition } from "../../entity/enums/marketplace-condition.enum";
import { MarketplaceStatus } from "../../entity/enums/marketplace-status.enum";

export class MarketplaceQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: MarketplaceCategory })
  @IsOptional()
  @IsString({ message: "category must be text" })
  category?: string;

  @ApiPropertyOptional({ enum: MarketplaceCondition })
  @IsOptional()
  @IsEnum(MarketplaceCondition, { message: "condition must be new, like new, good, fair, or poor" })
  condition?: MarketplaceCondition;

  @ApiPropertyOptional({ example: "laptop" })
  @IsOptional()
  @IsString({ message: "search must be text" })
  search?: string;

  @ApiPropertyOptional({ enum: MarketplaceStatus })
  @IsOptional()
  @IsEnum(MarketplaceStatus, { message: "status must be PENDING_APPROVAL, APPROVED, REJECTED, or SOLD" })
  status?: MarketplaceStatus;

  @ApiPropertyOptional({ example: "CAMPUS_ADMIN", description: "Filter by seller role (e.g. CAMPUS_ADMIN)" })
  @IsOptional()
  @IsString({ message: "sellerRole must be text" })
  sellerRole?: string;

  @ApiPropertyOptional({ example: "BUY_SELL", enum: ["CAMPUS_STORE", "BUY_SELL"] })
  @IsOptional()
  @IsString({ message: "listingType must be text" })
  listingType?: string;
}
