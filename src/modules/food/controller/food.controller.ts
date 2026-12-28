import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiProduces, ApiResponse, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { API_ERROR_DESCRIPTIONS } from "src/core/common/constants/api-docs.constants";
import { Public } from "src/core/common/decorators/public.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import {
  CHANGEPAY_PASSTHROUGH_RESPONSE_SCHEMA,
  FOOD_API_ERROR_DESCRIPTIONS,
  FOOD_DEFAULT_ORDERS_PAGE_SIZE,
  FOOD_DEFAULT_PAGE,
  FOOD_DEFAULT_PAGE_SIZE,
} from "../constants/food.constants";
import { CreateFoodAddressReqDto, UpdateFoodAddressReqDto } from "../dto/request/create-address.req.dto";
import { CreateFoodOrderReqDto } from "../dto/request/create-food-order.req.dto";
import { UpdateFoodCartReqDto } from "../dto/request/update-cart.req.dto";
import { FoodAddressPageResDto } from "../dto/response/food-address-page.res.dto";
import { FoodAddressResDto } from "../dto/response/food-address.res.dto";
import { FoodBusinessPageResDto } from "../dto/response/food-business-page.res.dto";
import { FoodBusinessResDto } from "../dto/response/food-business.res.dto";
import { FoodCartResDto } from "../dto/response/food-cart.res.dto";
import { FoodOrderPageResDto } from "../dto/response/food-order-page.res.dto";
import { FoodOrderResDto } from "../dto/response/food-order.res.dto";
import { FoodProductPageResDto } from "../dto/response/food-product-page.res.dto";
import { FoodProductResDto } from "../dto/response/food-product.res.dto";
import { FoodRazorpayCheckoutSessionResDto } from "../dto/response/food-razorpay-checkout-session.res.dto";
import { FoodRazorpayParamsResDto } from "../dto/response/food-razorpay-params.res.dto";
import { FoodStatusResDto } from "../dto/response/food-status.res.dto";
import { FoodService } from "../service/food.service";

@ApiTags("Food")
@ApiBearerAuth()
@Controller("food")
export class FoodController {
  constructor(private readonly foodService: FoodService) {}

  @Get("status")
  @ApiOperation({ summary: "Whether ChangePay food ordering is configured" })
  @ApiResponse({ status: HttpStatus.OK, description: "Food ordering status", type: FoodStatusResDto })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  status() {
    return ApiResponseDto.success(this.foodService.status(), "Food status");
  }

  @Get("businesses")
  @ApiOperation({ summary: "List campus food businesses from ChangePay" })
  @ApiResponse({ status: HttpStatus.OK, description: "Businesses retrieved; ChangePay may answer a bare array instead of a page", type: FoodBusinessPageResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async listBusinesses(
    @CurrentUser() user: JwtPayload,
    @Query("search") search?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    const data = await this.foodService.listBusinesses(
      user.sub,
      search,
      page ? Number(page) : FOOD_DEFAULT_PAGE,
      pageSize ? Number(pageSize) : FOOD_DEFAULT_PAGE_SIZE,
    );
    return ApiResponseDto.success(data, "Businesses retrieved");
  }

  @Get("businesses/:businessId")
  @ApiOperation({ summary: "Get food business details" })
  @ApiResponse({ status: HttpStatus.OK, description: "Business retrieved", type: FoodBusinessResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async getBusiness(@CurrentUser() user: JwtPayload, @Param("businessId") businessId: string) {
    const data = await this.foodService.getBusiness(user.sub, businessId);
    return ApiResponseDto.success(data, "Business retrieved");
  }

  @Get("businesses/:businessId/open")
  @ApiOperation({ summary: "Check if a food business is open" })
  @ApiResponse({ status: HttpStatus.OK, description: "Open status retrieved", schema: CHANGEPAY_PASSTHROUGH_RESPONSE_SCHEMA })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async getBusinessOpen(@CurrentUser() user: JwtPayload, @Param("businessId") businessId: string) {
    const data = await this.foodService.getBusinessOpen(user.sub, businessId);
    return ApiResponseDto.success(data, "Open status retrieved");
  }

  @Get("businesses/:businessId/categories")
  @ApiOperation({ summary: "List menu categories" })
  @ApiResponse({ status: HttpStatus.OK, description: "Categories retrieved", schema: CHANGEPAY_PASSTHROUGH_RESPONSE_SCHEMA })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async listCategories(@CurrentUser() user: JwtPayload, @Param("businessId") businessId: string) {
    const data = await this.foodService.listCategories(user.sub, businessId);
    return ApiResponseDto.success(data, "Categories retrieved");
  }

  @Get("businesses/:businessId/products")
  @ApiOperation({ summary: "List menu products / SKUs" })
  @ApiResponse({ status: HttpStatus.OK, description: "Products retrieved", type: FoodProductPageResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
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
      page ? Number(page) : FOOD_DEFAULT_PAGE,
      pageSize ? Number(pageSize) : FOOD_DEFAULT_PAGE_SIZE,
      filter,
    );
    return ApiResponseDto.success(data, "Products retrieved");
  }

  @Get("businesses/:businessId/categories/:categoryId/products")
  @ApiOperation({ summary: "List products in a category" })
  @ApiResponse({ status: HttpStatus.OK, description: "Category products retrieved; ChangePay may answer a bare array instead of a page", type: FoodProductPageResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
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
      page ? Number(page) : FOOD_DEFAULT_PAGE,
      pageSize ? Number(pageSize) : FOOD_DEFAULT_PAGE_SIZE,
    );
    return ApiResponseDto.success(data, "Category products retrieved");
  }

  @Get("businesses/:businessId/products/:productId")
  @ApiOperation({ summary: "Get one product with SKUs" })
  @ApiResponse({ status: HttpStatus.OK, description: "Product retrieved", type: FoodProductResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async getProduct(
    @CurrentUser() user: JwtPayload,
    @Param("businessId") businessId: string,
    @Param("productId", ParseIntPipe) productId: number,
  ) {
    const data = await this.foodService.getProduct(user.sub, businessId, productId);
    return ApiResponseDto.success(data, "Product retrieved");
  }

  @Get("businesses/:businessId/skus/:skuId/addons")
  @ApiOperation({ summary: "List add-ons for a SKU" })
  @ApiResponse({ status: HttpStatus.OK, description: "Add-ons retrieved", schema: CHANGEPAY_PASSTHROUGH_RESPONSE_SCHEMA })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async listSkuAddons(
    @CurrentUser() user: JwtPayload,
    @Param("businessId") businessId: string,
    @Param("skuId", ParseIntPipe) skuId: number,
  ) {
    const data = await this.foodService.listSkuAddons(user.sub, businessId, skuId);
    return ApiResponseDto.success(data, "Add-ons retrieved");
  }

  @Get("addresses")
  @ApiOperation({ summary: "List ChangePay delivery addresses for this student" })
  @ApiResponse({ status: HttpStatus.OK, description: "Addresses retrieved; ChangePay may answer a bare array instead of a page", type: FoodAddressPageResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async listAddresses(@CurrentUser() user: JwtPayload) {
    const data = await this.foodService.listAddresses(user.sub);
    return ApiResponseDto.success(data, "Addresses retrieved");
  }

  @Post("addresses")
  @ApiOperation({ summary: "Create a delivery address" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Address created", type: FoodAddressResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async createAddress(@CurrentUser() user: JwtPayload, @Body() body: CreateFoodAddressReqDto) {
    const data = await this.foodService.createAddress(user.sub, body);
    return ApiResponseDto.success(data, "Address created");
  }

  @Patch("addresses/:addressId")
  @ApiOperation({ summary: "Update a delivery address" })
  @ApiResponse({ status: HttpStatus.OK, description: "Address updated", type: FoodAddressResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async updateAddress(
    @CurrentUser() user: JwtPayload,
    @Param("addressId") addressId: string,
    @Body() body: UpdateFoodAddressReqDto,
  ) {
    const data = await this.foodService.updateAddress(user.sub, addressId, body);
    return ApiResponseDto.success(data, "Address updated");
  }

  @Delete("addresses/:addressId")
  @ApiOperation({ summary: "Delete a delivery address" })
  @ApiResponse({ status: HttpStatus.OK, description: "Address deleted; data is null" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async deleteAddress(@CurrentUser() user: JwtPayload, @Param("addressId") addressId: string) {
    await this.foodService.deleteAddress(user.sub, addressId);
    return ApiResponseDto.success(null, "Address deleted");
  }

  @Put("cart")
  @ApiOperation({ summary: "Create or replace the ChangePay cart and get priced totals" })
  @ApiResponse({ status: HttpStatus.OK, description: "Cart priced and updated", type: FoodCartResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async updateCart(@CurrentUser() user: JwtPayload, @Body() body: UpdateFoodCartReqDto) {
    const data = await this.foodService.updateCart(user.sub, body);
    return ApiResponseDto.success(data, "Cart updated");
  }

  @Get("cart")
  @ApiOperation({ summary: "Read the current cart" })
  @ApiResponse({ status: HttpStatus.OK, description: "Cart retrieved", type: FoodCartResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async getCart(@CurrentUser() user: JwtPayload) {
    const data = await this.foodService.getCart(user.sub);
    return ApiResponseDto.success(data, "Cart retrieved");
  }

  @Delete("cart")
  @ApiOperation({ summary: "Clear the current cart" })
  @ApiResponse({ status: HttpStatus.OK, description: "Cart cleared; data is null" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async clearCart(@CurrentUser() user: JwtPayload) {
    await this.foodService.clearCart(user.sub);
    return ApiResponseDto.success(null, "Cart cleared");
  }

  @Post("orders")
  @ApiOperation({ summary: "Place a food order" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Order created", type: FoodOrderResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async createOrder(@CurrentUser() user: JwtPayload, @Body() body: CreateFoodOrderReqDto) {
    const data = await this.foodService.createOrder(user.sub, body);
    return ApiResponseDto.success(data, "Order created");
  }

  @Get("orders")
  @ApiOperation({ summary: "List food orders for this student" })
  @ApiResponse({ status: HttpStatus.OK, description: "Orders retrieved; ChangePay may answer a bare array instead of a page", type: FoodOrderPageResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async listOrders(
    @CurrentUser() user: JwtPayload,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
  ) {
    const data = await this.foodService.listOrders(
      user.sub,
      page ? Number(page) : FOOD_DEFAULT_PAGE,
      pageSize ? Number(pageSize) : FOOD_DEFAULT_ORDERS_PAGE_SIZE,
    );
    return ApiResponseDto.success(data, "Orders retrieved");
  }

  @Get("orders/:orderId")
  @ApiOperation({ summary: "Get food order detail and payment status" })
  @ApiResponse({ status: HttpStatus.OK, description: "Order retrieved", type: FoodOrderResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async getOrder(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const data = await this.foodService.getOrder(user.sub, orderId);
    return ApiResponseDto.success(data, "Order retrieved");
  }

  @Get("orders/:orderId/razorpay")
  @ApiOperation({ summary: "Get or create Razorpay checkout params" })
  @ApiResponse({ status: HttpStatus.OK, description: "Razorpay params retrieved", type: FoodRazorpayParamsResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async getRazorpay(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const data = await this.foodService.getRazorpayParams(user.sub, orderId);
    return ApiResponseDto.success(data, "Razorpay params retrieved");
  }

  @Post("orders/:orderId/razorpay/session")
  @ApiOperation({
    summary: "Create a short-lived Razorpay Checkout session URL for the mobile WebBrowser flow",
  })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Razorpay checkout session created", type: FoodRazorpayCheckoutSessionResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async createRazorpaySession(
    @CurrentUser() user: JwtPayload,
    @Param("orderId") orderId: string,
  ) {
    const data = await this.foodService.createRazorpayCheckoutSession(user.sub, orderId);
    return ApiResponseDto.success(data, "Razorpay checkout session created");
  }

  @Public()
  @Get("public/razorpay-checkout/:ticket")
  @ApiOperation({ summary: "Hosted Razorpay Checkout page (ticket from razorpay/session)" })
  @ApiProduces("text/html")
  @ApiResponse({ status: HttpStatus.OK, description: "Hosted Razorpay Checkout HTML page", schema: { type: "string" } })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: FOOD_API_ERROR_DESCRIPTIONS.CHECKOUT_TICKET_INVALID })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  @Header("Content-Type", "text/html; charset=utf-8")
  @Header("Cache-Control", "no-store")
  async razorpayCheckoutPage(@Param("ticket") ticket: string, @Res() res: Response) {
    const html = await this.foodService.renderRazorpayCheckoutHtml(ticket);
    res.type("html").send(html);
  }

  @Post("orders/:orderId/payment")
  @ApiOperation({
    summary: "Claim COD payment for an unpaid order (legacy; prefer Razorpay gateway checkout)",
  })
  @ApiResponse({ status: HttpStatus.CREATED, description: "COD payment claimed", schema: CHANGEPAY_PASSTHROUGH_RESPONSE_SCHEMA })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async claimCod(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const data = await this.foodService.claimCodPayment(user.sub, orderId);
    return ApiResponseDto.success(data, "COD payment claimed");
  }

  @Post("orders/:orderId/cancel-checkout")
  @ApiOperation({ summary: "Abandon an unpaid CUSTOMER_PENDING checkout" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Checkout cancelled", schema: CHANGEPAY_PASSTHROUGH_RESPONSE_SCHEMA })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: FOOD_API_ERROR_DESCRIPTIONS.BAD_REQUEST })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: FOOD_API_ERROR_DESCRIPTIONS.PROVIDER_FAILED })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: FOOD_API_ERROR_DESCRIPTIONS.NOT_CONFIGURED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async cancelCheckout(@CurrentUser() user: JwtPayload, @Param("orderId") orderId: string) {
    const data = await this.foodService.cancelCheckout(user.sub, orderId);
    return ApiResponseDto.success(data, "Checkout cancelled");
  }
}
