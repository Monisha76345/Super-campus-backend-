import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { CreateFoodOrderReqDto } from "src/modules/food/dto/request/create-food-order.req.dto";
import { UpdateFoodCartReqDto } from "src/modules/food/dto/request/update-cart.req.dto";
import { FoodService } from "src/modules/food/service/food.service";

/**
 * Official Campus Store commerce via ChangePay (SellerApp catalog + payments).
 * Reuses the same ChangePay session/cart/order stack as Food; Buy & Sell stays separate.
 */
@ApiTags("Campus Store")
@ApiBearerAuth()
@Controller("store")
export class StoreController {
  constructor(private readonly foodService: FoodService) {}

  @Get("status")
  @ApiOperation({ summary: "Whether ChangePay campus store ordering is configured" })
  status() {
    return ApiResponseDto.success(this.foodService.status(), "Store status");
  }

  @Get("businesses")
  @ApiOperation({ summary: "List official campus store businesses from ChangePay" })
  async listBusinesses(
    @CurrentUser() user: JwtPayload,
    @Query("search") search?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    const data = await this.foodService.listBusinesses(
      user.sub,
      search,
      page ? Number(page) : 1,
      pageSize ? Number(pageSize) : 20,
    );
    return ApiResponseDto.success(data, "Businesses retrieved");
  }

  @Get("businesses/:businessId")
  @ApiOperation({ summary: "Get campus store business details" })
  async getBusiness(@CurrentUser() user: JwtPayload, @Param("businessId") businessId: string) {
    const data = await this.foodService.getBusiness(user.sub, businessId);
    return ApiResponseDto.success(data, "Business retrieved");
  }

  @Get("businesses/:businessId/open")
  @ApiOperation({ summary: "Check if a campus store is open" })
  async getBusinessOpen(@CurrentUser() user: JwtPayload, @Param("businessId") businessId: string) {
    const data = await this.foodService.getBusinessOpen(user.sub, businessId);
    return ApiResponseDto.success(data, "Open status retrieved");
  }

  @Get("businesses/:businessId/categories")
  @ApiOperation({ summary: "List store catalog categories" })
  async listCategories(@CurrentUser() user: JwtPayload, @Param("businessId") businessId: string) {
    const data = await this.foodService.listCategories(user.sub, businessId);
    return ApiResponseDto.success(data, "Categories retrieved");
  }

  @Get("businesses/:businessId/products")
  @ApiOperation({ summary: "List store products / SKUs" })
  async listProducts(
    @CurrentUser() user: JwtPayload,
    @Param("businessId") businessId: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("filter") filter?: string,
  ) {
    const data = await this.foodService.listProducts(
      user.sub,
      businessId,
      page ? Number(page) : 1,
      pageSize ? Number(pageSize) : 20,
      filter,
    );
    return ApiResponseDto.success(data, "Products retrieved");
  }

  @Get("businesses/:businessId/categories/:categoryId/products")
  @ApiOperation({ summary: "List products in a store category" })
  async listCategoryProducts(
    @CurrentUser() user: JwtPayload,
    @Param("businessId") businessId: string,
    @Param("categoryId", ParseIntPipe) categoryId: number,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    const data = await this.foodService.listCategoryProducts(
      user.sub,
      businessId,
      categoryId,
      page ? Number(page) : 1,
      pageSize ? Number(pageSize) : 20,
    );
    return ApiResponseDto.success(data, "Category products retrieved");
  }

  @Get("businesses/:businessId/products/:productId")
  @ApiOperation({ summary: "Get one store product with SKUs" })
  async getProduct(
    @CurrentUser() user: JwtPayload,
    @Param("businessId") businessId: string,
    @Param("productId", ParseIntPipe) productId: number,
  ) {
    const data = await this.foodService.getProduct(user.sub, businessId, productId);
    return ApiResponseDto.success(data, "Product retrieved");
  }

  @Put("cart")
  @ApiOperation({ summary: "Price / update the campus store ChangePay cart" })
  async updateCart(@CurrentUser() user: JwtPayload, @Body() body: UpdateFoodCartReqDto) {
    const data = await this.foodService.updateCart(user.sub, body);
    return ApiResponseDto.success(data, "Cart updated");
  }

  @Get("cart")
  @ApiOperation({ summary: "Read the current campus store cart" })
  async getCart(@CurrentUser() user: JwtPayload) {
    const data = await this.foodService.getCart(user.sub);
    return ApiResponseDto.success(data, "Cart retrieved");
  }

  @Delete("cart")
  @ApiOperation({ summary: "Clear the current campus store cart" })
  async clearCart(@CurrentUser() user: JwtPayload) {
    await this.foodService.clearCart(user.sub);
    return ApiResponseDto.success(null, "Cart cleared");
  }

  @Post("orders")
  @ApiOperation({ summary: "Place a campus store order (COD or Razorpay)" })
  async createOrder(@CurrentUser() user: JwtPayload, @Body() body: CreateFoodOrderReqDto) {
    const data = await this.foodService.createOrder(user.sub, body);
    return ApiResponseDto.success(data, "Order created");
  }

  @Get("orders")
  @ApiOperation({ summary: "List campus store orders for this student" })
  async listOrders(
    @CurrentUser() user: JwtPayload,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    const data = await this.foodService.listOrders(
      user.sub,
      page ? Number(page) : 1,
      pageSize ? Number(pageSize) : 10,
    );
    return ApiResponseDto.success(data, "Orders retrieved");
  }

  @Get("orders/:orderId")
  @ApiOperation({ summary: "Get store order detail and payment status" })
  async getOrder(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const data = await this.foodService.getOrder(user.sub, orderId);
    return ApiResponseDto.success(data, "Order retrieved");
  }

  @Get("orders/:orderId/razorpay")
  @ApiOperation({ summary: "Get or create Razorpay checkout params for a store order" })
  async getRazorpay(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const data = await this.foodService.getRazorpayParams(user.sub, orderId);
    return ApiResponseDto.success(data, "Razorpay params retrieved");
  }

  @Post("orders/:orderId/payment")
  @ApiOperation({ summary: "Claim COD payment for an unpaid store order" })
  async claimCod(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const data = await this.foodService.claimCodPayment(user.sub, orderId);
    return ApiResponseDto.success(data, "COD payment claimed");
  }

  @Post("orders/:orderId/cancel-checkout")
  @ApiOperation({ summary: "Abandon an unpaid CUSTOMER_PENDING store checkout" })
  async cancelCheckout(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const data = await this.foodService.cancelCheckout(user.sub, orderId);
    return ApiResponseDto.success(data, "Checkout cancelled");
  }
}
