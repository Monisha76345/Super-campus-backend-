import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { LISTING_PUBLISHED_MESSAGE, LISTING_SUBMITTED_MESSAGE } from "../constants/marketplace.constants";
import { CreateMarketplaceItemReqDto } from "../dto/request/create-marketplace-item.req.dto";
import { MarketplaceQueryDto } from "../dto/request/marketplace-query.dto";
import { UpdateItemStatusReqDto } from "../dto/request/update-item-status.req.dto";
import { MarketplaceItemResDto } from "../dto/response/marketplace-item.res.dto";
import { MarketplaceLikeResDto } from "../dto/response/marketplace-like.res.dto";
import { MarketplaceStatus } from "../entity/enums/marketplace-status.enum";
import { MarketplaceService } from "../service/marketplace.service";

@ApiTags("Marketplace")
@ApiBearerAuth()
@Controller("marketplace")
export class MarketplaceController {
  constructor(private readonly marketplaceService: MarketplaceService) {}

  @Post("items")
  @ApiOperation({
    summary: "Publish a marketplace listing",
    description:
      "Admin postings are approved immediately; student listings enter PENDING_APPROVAL review status.",
  })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Listing published or submitted for review", type: MarketplaceItemResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The request body failed validation" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The listing could not be created" })
  async createItem(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateMarketplaceItemReqDto,
  ): Promise<ApiResponseDto<MarketplaceItemResDto>> {
    const result = await this.marketplaceService.createItem(user, dto);
    const message =
      result.status === MarketplaceStatus.APPROVED
        ? LISTING_PUBLISHED_MESSAGE
        : LISTING_SUBMITTED_MESSAGE;
    return ApiResponseDto.success(result, message);
  }

  @Get("items")
  @ApiOperation({
    summary: "Browse approved marketplace listings",
    description: "Filter by category, condition, or search query.",
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: "One page of approved listings matching the filters; pagination is in metadata.pagination",
    type: [MarketplaceItemResDto],
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "A query parameter failed validation" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The listings could not be loaded" })
  async listItems(
    @CurrentUser() user: JwtPayload,
    @Query() query: MarketplaceQueryDto,
  ): Promise<ApiResponseDto<MarketplaceItemResDto[]>> {
    const result = await this.marketplaceService.findAll(user, query);
    return ApiResponseDto.success(result, "Success");
  }

  @Get("items/my")
  @ApiOperation({
    summary: "List current user's listings",
    description: "Returns the user's listings one page at a time, including pending, approved, and sold.",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of listings created by the current user; pagination is in metadata.pagination", type: [MarketplaceItemResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "page or limit failed validation" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Your listings could not be loaded" })
  async myItems(
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<MarketplaceItemResDto[]>> {
    const result = await this.marketplaceService.findMyItems(user, query);
    return ApiResponseDto.success(result, "Success");
  }

  @Get("items/pending")
  @ApiOperation({
    summary: "Admin only: List items pending review",
    description: "Returns items submitted by students waiting for admin moderation.",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of listings waiting for review; pagination is in metadata.pagination", type: [MarketplaceItemResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "page or limit failed validation" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "The caller is not a campus administrator" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The review queue could not be loaded" })
  async pendingItems(
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<MarketplaceItemResDto[]>> {
    const result = await this.marketplaceService.findPending(user, query);
    return ApiResponseDto.success(result, "Success");
  }

  @Get("items/:id")
  @ApiOperation({
    summary: "Get marketplace item details",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "Listing details", type: MarketplaceItemResDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No listing exists with this ID" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The listing could not be loaded" })
  async getItem(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ): Promise<ApiResponseDto<MarketplaceItemResDto>> {
    const result = await this.marketplaceService.findById(user, id);
    return ApiResponseDto.success(result, "Success");
  }

  @Patch("items/:id/status")
  @ApiOperation({
    summary: "Update listing status (Approve / Reject / Mark Sold)",
    description: "Admin can approve or reject; seller or admin can mark as sold.",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "Listing status updated", type: MarketplaceItemResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The status or rejection reason failed validation" })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: "A non-admin tried to approve or reject, or someone other than the seller or an admin tried to mark it sold",
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No listing exists with this ID" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The listing status could not be updated" })
  async updateStatus(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() dto: UpdateItemStatusReqDto,
  ): Promise<ApiResponseDto<MarketplaceItemResDto>> {
    const result = await this.marketplaceService.updateStatus(user, id, dto);
    return ApiResponseDto.success(result, `Listing status updated to ${result.status}`);
  }

  @Post("items/:id/like")
  @ApiOperation({
    summary: "Toggle like on a listing",
    description: "Likes or unlikes an item, incrementing or decrementing likeCount.",
  })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Like toggled", type: MarketplaceLikeResDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No listing exists with this ID" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Your like could not be updated" })
  async toggleLike(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ): Promise<ApiResponseDto<MarketplaceLikeResDto>> {
    const result = await this.marketplaceService.toggleLike(user, id);
    return ApiResponseDto.success(result, result.isLiked ? "Item liked" : "Item unliked");
  }

  @Delete("items/:id")
  @ApiOperation({
    summary: "Delete a listing",
  })
  @ApiResponse({ status: HttpStatus.OK, description: "Listing deleted" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "The caller is neither the seller nor an administrator" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No listing exists with this ID" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The listing could not be deleted" })
  async deleteItem(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ): Promise<ApiResponseDto<null>> {
    await this.marketplaceService.deleteItem(user, id);
    return ApiResponseDto.success(null, "Listing deleted successfully");
  }
}
