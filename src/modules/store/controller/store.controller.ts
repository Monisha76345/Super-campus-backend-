import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { API_ERROR_DESCRIPTIONS } from "src/core/common/constants/api-docs.constants";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { CHANGEPAY_PASSTHROUGH_RESPONSE_SCHEMA } from "src/modules/food/constants/food.constants";
import { CreateFoodOrderReqDto } from "src/modules/food/dto/request/create-food-order.req.dto";
import { UpdateFoodCartReqDto } from "src/modules/food/dto/request/update-cart.req.dto";
import { FoodBusinessPageResDto } from "src/modules/food/dto/response/food-business-page.res.dto";
import { FoodBusinessResDto } from "src/modules/food/dto/response/food-business.res.dto";
import { FoodCartResDto } from "src/modules/food/dto/response/food-cart.res.dto";
import { FoodOrderPageResDto } from "src/modules/food/dto/response/food-order-page.res.dto";
import { FoodOrderResDto } from "src/modules/food/dto/response/food-order.res.dto";
import { FoodProductPageResDto } from "src/modules/food/dto/response/food-product-page.res.dto";
import { FoodProductResDto } from "src/modules/food/dto/response/food-product.res.dto";
import { FoodRazorpayCheckoutSessionResDto } from "src/modules/food/dto/response/food-razorpay-checkout-session.res.dto";
import { FoodRazorpayParamsResDto } from "src/modules/food/dto/response/food-razorpay-params.res.dto";
import { FoodStatusResDto } from "src/modules/food/dto/response/food-status.res.dto";
import {
  STORE_API_ERROR_DESCRIPTIONS,
  STORE_DEFAULT_ORDERS_PAGE_SIZE,
  STORE_DEFAULT_PAGE,
  STORE_DEFAULT_PAGE_SIZE,
} from "../constants/store.constants";
import { StoreService } from "../service/store.service";

/**
 * Official Campus Store commerce via ChangePay (SellerApp catalog + payments).
 * Reuses the same ChangePay session/cart/order stack as Food; Buy & Sell stays separate.
 */
@ApiTags("Campus Store")
@ApiBearerAuth()
@Controller("store")
export class StoreController {
  constructor(private readonly storeService: StoreService) {}

  @Get("status")
  @ApiOperation({ summary: "Whether ChangePay campus store ordering is configured" })
  @ApiResponse({ status: HttpStatus.OK, description: "Store ordering status", type: FoodStatusResDto })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  status() {
    return ApiResponseDto.success(this.storeService.status(), "Store status");
  }

  @Get("businesses")
  @ApiOperation({ summary: "List official campus store businesses from ChangePay" })
  @ApiResponse({ status: HttpStatus.OK, description: "Businesses retrieved; ChangePay may answer a bare array instead of a page", type: FoodBusinessPageResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async listBusinesses(
    @CurrentUser() user: JwtPayload,
    @Query("search") search?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    const data = await this.storeService.listBusinesses(
      user.sub,
      search,
      page ? Number(page) : STORE_DEFAULT_PAGE,
      pageSize ? Number(pageSize) : STORE_DEFAULT_PAGE_SIZE,
    );
    return ApiResponseDto.success(data, "Businesses retrieved");
  }

  @Get("businesses/:businessId")
  @ApiOperation({ summary: "Get campus store business details" })
  @ApiResponse({ status: HttpStatus.OK, description: "Business retrieved", type: FoodBusinessResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async getBusiness(@CurrentUser() user: JwtPayload, @Param("businessId") businessId: string) {
    const data = await this.storeService.getBusiness(user.sub, businessId);
    return ApiResponseDto.success(data, "Business retrieved");
  }

  @Get("businesses/:businessId/open")
  @ApiOperation({ summary: "Check if a campus store is open" })
  @ApiResponse({ status: HttpStatus.OK, description: "Open status retrieved", schema: CHANGEPAY_PASSTHROUGH_RESPONSE_SCHEMA })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async getBusinessOpen(@CurrentUser() user: JwtPayload, @Param("businessId") businessId: string) {
    const data = await this.storeService.getBusinessOpen(user.sub, businessId);
    return ApiResponseDto.success(data, "Open status retrieved");
  }

  @Get("businesses/:businessId/categories")
  @ApiOperation({ summary: "List store catalog categories" })
  @ApiResponse({ status: HttpStatus.OK, description: "Categories retrieved", schema: CHANGEPAY_PASSTHROUGH_RESPONSE_SCHEMA })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async listCategories(@CurrentUser() user: JwtPayload, @Param("businessId") businessId: string) {
    const data = await this.storeService.listCategories(user.sub, businessId);
    return ApiResponseDto.success(data, "Categories retrieved");
  }

  @Get("businesses/:businessId/products")
  @ApiOperation({ summary: "List store products / SKUs" })
  @ApiResponse({ status: HttpStatus.OK, description: "Products retrieved", type: FoodProductPageResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async listProducts(
    @CurrentUser() user: JwtPayload,
    @Param("businessId") businessId: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("filter") filter?: string,
  ) {
    const data = await this.storeService.listProducts(
      user.sub,
      businessId,
      page ? Number(page) : STORE_DEFAULT_PAGE,
      pageSize ? Number(pageSize) : STORE_DEFAULT_PAGE_SIZE,
      filter,
    );
    return ApiResponseDto.success(data, "Products retrieved");
  }

  @Get("businesses/:businessId/categories/:categoryId/products")
  @ApiOperation({ summary: "List products in a store category" })
  @ApiResponse({ status: HttpStatus.OK, description: "Category products retrieved; ChangePay may answer a bare array instead of a page", type: FoodProductPageResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async listCategoryProducts(
    @CurrentUser() user: JwtPayload,
    @Param("businessId") businessId: string,
    @Param("categoryId", ParseIntPipe) categoryId: number,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    const data = await this.storeService.listCategoryProducts(
      user.sub,
      businessId,
      categoryId,
      page ? Number(page) : STORE_DEFAULT_PAGE,
      pageSize ? Number(pageSize) : STORE_DEFAULT_PAGE_SIZE,
    );
    return ApiResponseDto.success(data, "Category products retrieved");
  }

  @Get("businesses/:businessId/products/:productId")
  @ApiOperation({ summary: "Get one store product with SKUs" })
  @ApiResponse({ status: HttpStatus.OK, description: "Product retrieved", type: FoodProductResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async getProduct(
    @CurrentUser() user: JwtPayload,
    @Param("businessId") businessId: string,
    @Param("productId", ParseIntPipe) productId: number,
  ) {
    const data = await this.storeService.getProduct(user.sub, businessId, productId);
    return ApiResponseDto.success(data, "Product retrieved");
  }

  @Put("cart")
  @ApiOperation({ summary: "Price / update the campus store ChangePay cart" })
  @ApiResponse({ status: HttpStatus.OK, description: "Cart priced and updated", type: FoodCartResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async updateCart(@CurrentUser() user: JwtPayload, @Body() body: UpdateFoodCartReqDto) {
    const data = await this.storeService.updateCart(user.sub, body);
    return ApiResponseDto.success(data, "Cart updated");
  }

  @Get("cart")
  @ApiOperation({ summary: "Read the current campus store cart" })
  @ApiResponse({ status: HttpStatus.OK, description: "Cart retrieved", type: FoodCartResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async getCart(@CurrentUser() user: JwtPayload) {
    const data = await this.storeService.getCart(user.sub);
    return ApiResponseDto.success(data, "Cart retrieved");
  }

  @Delete("cart")
  @ApiOperation({ summary: "Clear the current campus store cart" })
  @ApiResponse({ status: HttpStatus.OK, description: "Cart cleared; data is null" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async clearCart(@CurrentUser() user: JwtPayload) {
    await this.storeService.clearCart(user.sub);
    return ApiResponseDto.success(null, "Cart cleared");
  }

  @Post("orders")
  @ApiOperation({ summary: "Place a campus store order (COD or Razorpay)" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Order created", type: FoodOrderResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async createOrder(@CurrentUser() user: JwtPayload, @Body() body: CreateFoodOrderReqDto) {
    const data = await this.storeService.createOrder(user.sub, body);
    return ApiResponseDto.success(data, "Order created");
  }

  @Get("orders")
  @ApiOperation({ summary: "List campus store orders for this student" })
  @ApiResponse({ status: HttpStatus.OK, description: "Orders retrieved; ChangePay may answer a bare array instead of a page", type: FoodOrderPageResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async listOrders(
    @CurrentUser() user: JwtPayload,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    const data = await this.storeService.listOrders(
      user.sub,
      page ? Number(page) : STORE_DEFAULT_PAGE,
      pageSize ? Number(pageSize) : STORE_DEFAULT_ORDERS_PAGE_SIZE,
    );
    return ApiResponseDto.success(data, "Orders retrieved");
  }

  @Get("orders/:orderId")
  @ApiOperation({ summary: "Get store order detail and payment status" })
  @ApiResponse({ status: HttpStatus.OK, description: "Order retrieved", type: FoodOrderResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async getOrder(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const data = await this.storeService.getOrder(user.sub, orderId);
    return ApiResponseDto.success(data, "Order retrieved");
  }

  @Get("orders/:orderId/razorpay")
  @ApiOperation({ summary: "Get or create Razorpay checkout params for a store order" })
  @ApiResponse({ status: HttpStatus.OK, description: "Razorpay params retrieved", type: FoodRazorpayParamsResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async getRazorpay(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const data = await this.storeService.getRazorpayParams(user.sub, orderId);
    return ApiResponseDto.success(data, "Razorpay params retrieved");
  }

  @Post("orders/:orderId/razorpay/session")
  @ApiOperation({
    summary: "Create a short-lived Razorpay Checkout session URL for the mobile WebBrowser flow",
  })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Razorpay checkout session created", type: FoodRazorpayCheckoutSessionResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async createRazorpaySession(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const data = await this.storeService.createRazorpayCheckoutSession(user.sub, orderId);
    return ApiResponseDto.success(data, "Razorpay checkout session created");
  }

  @Post("orders/:orderId/payment")
  @ApiOperation({ summary: "Claim COD payment for an unpaid store order" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "COD payment claimed", schema: CHANGEPAY_PASSTHROUGH_RESPONSE_SCHEMA })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async claimCod(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const data = await this.storeService.claimCodPayment(user.sub, orderId);
    return ApiResponseDto.success(data, "COD payment claimed");
  }

  @Post("orders/:orderId/cancel-checkout")
  @ApiOperation({ summary: "Abandon an unpaid CUSTOMER_PENDING store checkout" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Checkout cancelled", schema: CHANGEPAY_PASSTHROUGH_RESPONSE_SCHEMA })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: STORE_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: STORE_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: STORE_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async cancelCheckout(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const data = await this.storeService.cancelCheckout(user.sub, orderId);
    return ApiResponseDto.success(data, "Checkout cancelled");
  }
}
