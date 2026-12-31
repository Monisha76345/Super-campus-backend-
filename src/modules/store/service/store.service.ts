import { Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { CreateFoodOrderReqDto } from "src/modules/food/dto/request/create-food-order.req.dto";
import { UpdateFoodCartReqDto } from "src/modules/food/dto/request/update-cart.req.dto";
import { FoodBusinessResDto } from "src/modules/food/dto/response/food-business.res.dto";
import { FoodCartResDto } from "src/modules/food/dto/response/food-cart.res.dto";
import { FoodOrderResDto } from "src/modules/food/dto/response/food-order.res.dto";
import { FoodProductPageResDto } from "src/modules/food/dto/response/food-product-page.res.dto";
import { FoodProductResDto } from "src/modules/food/dto/response/food-product.res.dto";
import { FoodRazorpayCheckoutSessionResDto } from "src/modules/food/dto/response/food-razorpay-checkout-session.res.dto";
import { FoodRazorpayParamsResDto } from "src/modules/food/dto/response/food-razorpay-params.res.dto";
import { FoodStatusResDto } from "src/modules/food/dto/response/food-status.res.dto";
import { FoodService } from "src/modules/food/service/food.service";
import {
  ChangePayPassthroughPayload,
  FoodBusinessListResult,
  FoodOrderListResult,
  FoodProductListResult,
} from "src/modules/food/types/food.types";

@Injectable()
export class StoreService {
  private readonly logger = new Logger(StoreService.name);

  constructor(private readonly food: FoodService) {}

  status(): FoodStatusResDto {
    return this.food.status();
  }

  async listBusinesses(
    userId: string,
    searchQuery: string | undefined,
    page: number,
    pageSize: number,
  ): Promise<FoodBusinessListResult> {
    try {
      this.logger.debug(`User ${userId} is listing store businesses search=${searchQuery ?? ""} page=${page} pageSize=${pageSize}`);
      return await this.food.listBusinesses(userId, searchQuery, page, pageSize);
    } catch (error) {
      rethrowServiceError(error, this.logger, `StoreService.listBusinesses userId=${userId}`, "Could not load the stores");
    }
  }

  async getBusiness(userId: string, businessId: string): Promise<FoodBusinessResDto> {
    try {
      this.logger.debug(`User ${userId} is loading store ${businessId}`);
      return await this.food.getBusiness(userId, businessId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `StoreService.getBusiness businessId=${businessId} userId=${userId}`, "Could not load the store");
    }
  }

  async getBusinessOpen(userId: string, businessId: string): Promise<ChangePayPassthroughPayload> {
    try {
      this.logger.debug(`User ${userId} is checking if store ${businessId} is open`);
      return await this.food.getBusinessOpen(userId, businessId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `StoreService.getBusinessOpen businessId=${businessId} userId=${userId}`,
        "Could not check if the store is open",
      );
    }
  }

  async listCategories(userId: string, businessId: string): Promise<ChangePayPassthroughPayload> {
    try {
      this.logger.debug(`User ${userId} is listing categories of store ${businessId}`);
      return await this.food.listCategories(userId, businessId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `StoreService.listCategories businessId=${businessId} userId=${userId}`, "Could not load the categories");
    }
  }

  async listProducts(
    userId: string,
    businessId: string,
    page: number,
    pageSize: number,
    filter?: string,
  ): Promise<FoodProductPageResDto> {
    try {
      this.logger.debug(
        `User ${userId} is listing products of store ${businessId} page=${page} pageSize=${pageSize} filter=${filter ?? ""}`,
      );
      return await this.food.listProducts(userId, businessId, page, pageSize, filter);
    } catch (error) {
      rethrowServiceError(error, this.logger, `StoreService.listProducts businessId=${businessId} userId=${userId}`, "Could not load the products");
    }
  }

  async listCategoryProducts(
    userId: string,
    businessId: string,
    categoryId: number,
    page: number,
    pageSize: number,
  ): Promise<FoodProductListResult> {
    try {
      this.logger.debug(
        `User ${userId} is listing products of category ${categoryId} in store ${businessId} page=${page} pageSize=${pageSize}`,
      );
      return await this.food.listCategoryProducts(userId, businessId, categoryId, page, pageSize);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `StoreService.listCategoryProducts businessId=${businessId} categoryId=${categoryId} userId=${userId}`,
        "Could not load the category products",
      );
    }
  }

  async getProduct(userId: string, businessId: string, productId: number): Promise<FoodProductResDto> {
    try {
      this.logger.debug(`User ${userId} is loading product ${productId} of store ${businessId}`);
      return await this.food.getProduct(userId, businessId, productId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `StoreService.getProduct businessId=${businessId} productId=${productId} userId=${userId}`,
        "Could not load the product",
      );
    }
  }

  async updateCart(userId: string, body: UpdateFoodCartReqDto): Promise<FoodCartResDto> {
    try {
      this.logger.debug(`User ${userId} is updating the store cart body=${JSON.stringify(redactSecrets(body))}`);
      return await this.food.updateCart(userId, body);
    } catch (error) {
      rethrowServiceError(error, this.logger, `StoreService.updateCart businessId=${body.business_id} userId=${userId}`, "Could not update your cart");
    }
  }

  async getCart(userId: string): Promise<FoodCartResDto> {
    try {
      this.logger.debug(`User ${userId} is loading the store cart`);
      return await this.food.getCart(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `StoreService.getCart userId=${userId}`, "Could not load your cart");
    }
  }

  async clearCart(userId: string): Promise<ChangePayPassthroughPayload> {
    try {
      this.logger.debug(`User ${userId} is clearing the store cart`);
      return await this.food.clearCart(userId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `StoreService.clearCart userId=${userId}`, "Could not clear your cart");
    }
  }

  async createOrder(userId: string, body: CreateFoodOrderReqDto): Promise<FoodOrderResDto> {
    try {
      this.logger.debug(`User ${userId} is placing a store order body=${JSON.stringify(redactSecrets(body))}`);
      return await this.food.createOrder(userId, body, { allowCod: true });
    } catch (error) {
      rethrowServiceError(error, this.logger, `StoreService.createOrder businessId=${body.business_id} userId=${userId}`, "Could not place your order");
    }
  }

  async listOrders(userId: string, page: number, pageSize: number): Promise<FoodOrderListResult> {
    try {
      this.logger.debug(`User ${userId} is listing store orders page=${page} pageSize=${pageSize}`);
      return await this.food.listOrders(userId, page, pageSize);
    } catch (error) {
      rethrowServiceError(error, this.logger, `StoreService.listOrders userId=${userId}`, "Could not load your orders");
    }
  }

  async getOrder(userId: string, orderId: string): Promise<FoodOrderResDto> {
    try {
      this.logger.debug(`User ${userId} is loading store order ${orderId}`);
      return await this.food.getOrder(userId, orderId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `StoreService.getOrder orderId=${orderId} userId=${userId}`, "Could not load the order");
    }
  }

  async getRazorpayParams(userId: string, orderId: string): Promise<FoodRazorpayParamsResDto> {
    try {
      this.logger.debug(`User ${userId} is loading Razorpay params for store order ${orderId}`);
      return await this.food.getRazorpayParams(userId, orderId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `StoreService.getRazorpayParams orderId=${orderId} userId=${userId}`,
        "Could not load the payment details",
      );
    }
  }

  async createRazorpayCheckoutSession(userId: string, orderId: string): Promise<FoodRazorpayCheckoutSessionResDto> {
    try {
      this.logger.debug(`User ${userId} is creating a Razorpay checkout session for store order ${orderId}`);
      return await this.food.createRazorpayCheckoutSession(userId, orderId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `StoreService.createRazorpayCheckoutSession orderId=${orderId} userId=${userId}`,
        "Could not start the payment checkout",
      );
    }
  }

  async claimCodPayment(userId: string, orderId: string): Promise<ChangePayPassthroughPayload> {
    try {
      this.logger.debug(`User ${userId} is claiming COD payment for store order ${orderId}`);
      return await this.food.claimCodPayment(userId, orderId);
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `StoreService.claimCodPayment orderId=${orderId} userId=${userId}`,
        "Could not confirm cash payment for the order",
      );
    }
  }

  async cancelCheckout(userId: string, orderId: string): Promise<ChangePayPassthroughPayload> {
    try {
      this.logger.debug(`User ${userId} is cancelling checkout for store order ${orderId}`);
      return await this.food.cancelCheckout(userId, orderId);
    } catch (error) {
      rethrowServiceError(error, this.logger, `StoreService.cancelCheckout orderId=${orderId} userId=${userId}`, "Could not cancel the checkout");
    }
  }
}
