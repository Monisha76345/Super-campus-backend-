import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "crypto";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { redactSecrets } from "src/core/common/http/redact-secrets";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { RedisService } from "src/core/redis/redis.service";
import { UserService } from "src/modules/user/service/user.service";
import {
  CHANGEPAY_ADDONS_PAGE_SIZE,
  CHANGEPAY_MAX_PAGE_SIZE,
  CHANGEPAY_ORDER_TYPE_PRODUCT,
  FOOD_DEFAULT_ORDERS_PAGE_SIZE,
  FOOD_DEFAULT_PAGE,
  FOOD_DEFAULT_PAGE_SIZE,
  FOOD_MESSAGES,
  RAZORPAY_CHECKOUT_CACHE_KEY_PREFIX,
  RAZORPAY_CHECKOUT_PAGE_PATH_PREFIX,
  RAZORPAY_CHECKOUT_TTL_SECONDS,
  VENDOR_JWT_CACHE_KEY_PREFIX,
  VENDOR_JWT_TTL_SECONDS,
} from "../constants/food.constants";
import { CreateFoodAddressReqDto, UpdateFoodAddressReqDto } from "../dto/request/create-address.req.dto";
import { CreateFoodOrderReqDto } from "../dto/request/create-food-order.req.dto";
import { UpdateFoodCartReqDto } from "../dto/request/update-cart.req.dto";
import { FoodDeliveryType } from "../entity/enums/food-delivery-type.enum";
import { FoodPaymentType } from "../entity/enums/food-payment-type.enum";
import { extractExternalLoginToken } from "../helpers/changepay-response.helper";
import { buildRazorpayCheckoutHtml } from "../helpers/razorpay-checkout-page.helper";
import {
  ChangePayExternalLoginResponse,
  FoodStatus,
  RazorpayCheckoutSession,
  RazorpayCheckoutTicket,
} from "../types/food.types";
import { ChangePayClientService } from "./changepay-client.service";

@Injectable()
export class FoodService {
  private readonly logger = new Logger(FoodService.name);

  constructor(
    private readonly changepay: ChangePayClientService,
    private readonly users: UserService,
    private readonly redis: RedisService,
    private readonly tenantContext: TenantContextService,
  ) {}

  status(): FoodStatus {
    return {
      enabled: this.changepay.isConfigured(),
      clusterId: this.changepay.isConfigured() ? this.changepay.clusterId : null,
    };
  }

  async listBusinesses(userId: string, searchQuery?: string, page = FOOD_DEFAULT_PAGE, pageSize = FOOD_DEFAULT_PAGE_SIZE) {
    try {
      this.logger.debug(`User ${userId} is listing businesses search=${searchQuery ?? ""} page=${page} pageSize=${pageSize}`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        path: "/api/v1/businesses/",
        vendorJwt,
        query: {
          cluster_id: this.changepay.clusterId,
          search_query: searchQuery,
          page,
          page_size: this.clampPageSize(pageSize),
        },
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.listBusinesses userId=${userId}`, "Could not load the businesses");
    }
  }

  async getBusiness(userId: string, businessId: string) {
    try {
      this.logger.debug(`User ${userId} is loading business ${businessId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        path: `/api/v1/businesses/${businessId}`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.getBusiness businessId=${businessId} userId=${userId}`, "Could not load the business");
    }
  }

  async getBusinessOpen(userId: string, businessId: string) {
    try {
      this.logger.debug(`User ${userId} is checking if business ${businessId} is open`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        path: `/api/v1/businesses/${businessId}/open`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.getBusinessOpen businessId=${businessId} userId=${userId}`,
        "Could not check if the business is open",
      );
    }
  }

  async listCategories(userId: string, businessId: string) {
    try {
      this.logger.debug(`User ${userId} is listing categories of business ${businessId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        path: `/api/v1/businesses/${businessId}/catalog/categories`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.listCategories businessId=${businessId} userId=${userId}`, "Could not load the categories");
    }
  }

  async listProducts(
    userId: string,
    businessId: string,
    page = FOOD_DEFAULT_PAGE,
    pageSize = FOOD_DEFAULT_PAGE_SIZE,
    filter?: string,
  ) {
    try {
      this.logger.debug(
        `User ${userId} is listing products of business ${businessId} page=${page} pageSize=${pageSize} filter=${filter ?? ""}`,
      );
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        path: `/api/v1/businesses/${businessId}/catalog/products`,
        vendorJwt,
        query: {
          page,
          page_size: this.clampPageSize(pageSize),
          filter,
          in_stock: true,
        },
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.listProducts businessId=${businessId} userId=${userId}`, "Could not load the products");
    }
  }

  async listCategoryProducts(
    userId: string,
    businessId: string,
    categoryId: number,
    page = FOOD_DEFAULT_PAGE,
    pageSize = FOOD_DEFAULT_PAGE_SIZE,
  ) {
    try {
      this.logger.debug(
        `User ${userId} is listing products of category ${categoryId} in business ${businessId} page=${page} pageSize=${pageSize}`,
      );
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        path: `/api/v1/businesses/${businessId}/catalog/categories/${categoryId}/products`,
        vendorJwt,
        query: {
          page,
          page_size: this.clampPageSize(pageSize),
        },
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.listCategoryProducts businessId=${businessId} categoryId=${categoryId} userId=${userId}`,
        "Could not load the category products",
      );
    }
  }

  async getProduct(userId: string, businessId: string, productId: number) {
    try {
      this.logger.debug(`User ${userId} is loading product ${productId} of business ${businessId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        path: `/api/v1/businesses/${businessId}/catalog/products/${productId}`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.getProduct businessId=${businessId} productId=${productId} userId=${userId}`,
        "Could not load the product",
      );
    }
  }

  async listSkuAddons(userId: string, businessId: string, skuId: number, page = FOOD_DEFAULT_PAGE) {
    try {
      this.logger.debug(`User ${userId} is listing add-ons of SKU ${skuId} in business ${businessId} page=${page}`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        path: `/api/v1/businesses/${businessId}/catalog/skus/${skuId}/addons_list`,
        vendorJwt,
        query: { page, page_size: CHANGEPAY_ADDONS_PAGE_SIZE },
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.listSkuAddons businessId=${businessId} skuId=${skuId} userId=${userId}`,
        "Could not load the add-ons",
      );
    }
  }

  async listAddresses(userId: string) {
    try {
      this.logger.debug(`User ${userId} is listing delivery addresses`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        path: "/api/v1/addresses/",
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.listAddresses userId=${userId}`, "Could not load your addresses");
    }
  }

  async createAddress(userId: string, body: CreateFoodAddressReqDto) {
    try {
      this.logger.debug(`User ${userId} is creating a delivery address body=${JSON.stringify(redactSecrets(body))}`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        method: "POST",
        path: "/api/v1/addresses/",
        vendorJwt,
        body,
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.createAddress userId=${userId}`, "Could not save the address");
    }
  }

  async updateAddress(userId: string, addressId: string, body: UpdateFoodAddressReqDto) {
    try {
      this.logger.debug(
        `User ${userId} is updating delivery address ${addressId} body=${JSON.stringify(redactSecrets(body))}`,
      );
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        method: "PATCH",
        path: `/api/v1/addresses/${addressId}`,
        vendorJwt,
        body,
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.updateAddress addressId=${addressId} userId=${userId}`, "Could not update the address");
    }
  }

  async deleteAddress(userId: string, addressId: string) {
    try {
      this.logger.debug(`User ${userId} is deleting delivery address ${addressId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        method: "DELETE",
        path: `/api/v1/addresses/${addressId}`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.deleteAddress addressId=${addressId} userId=${userId}`, "Could not delete the address");
    }
  }

  async updateCart(userId: string, body: UpdateFoodCartReqDto) {
    try {
      this.logger.debug(`User ${userId} is updating the cart body=${JSON.stringify(redactSecrets(body))}`);
      if (body.delivery_type === FoodDeliveryType.DA_DELIVERY && !body.delivery_address_id) {
        throw new HttpException(FOOD_MESSAGES.DELIVERY_ADDRESS_REQUIRED, HttpStatus.BAD_REQUEST);
      }
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        method: "PUT",
        path: "/api/v1/orders/cart",
        vendorJwt,
        body: {
          business_id: body.business_id,
          order_type: CHANGEPAY_ORDER_TYPE_PRODUCT,
          delivery_type: body.delivery_type,
          order_items: body.order_items,
          delivery_address_id: body.delivery_address_id,
          customer_note: body.customer_note,
        },
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.updateCart businessId=${body.business_id} userId=${userId}`, "Could not update your cart");
    }
  }

  async getCart(userId: string) {
    try {
      this.logger.debug(`User ${userId} is loading the cart`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        path: "/api/v1/orders/cart",
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.getCart userId=${userId}`, "Could not load your cart");
    }
  }

  async clearCart(userId: string) {
    try {
      this.logger.debug(`User ${userId} is clearing the cart`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        method: "DELETE",
        path: "/api/v1/orders/cart",
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.clearCart userId=${userId}`, "Could not clear your cart");
    }
  }

  async createOrder(userId: string, body: CreateFoodOrderReqDto) {
    try {
      this.logger.debug(`User ${userId} is placing an order body=${JSON.stringify(redactSecrets(body))}`);
      if (body.delivery_type === FoodDeliveryType.DA_DELIVERY && !body.delivery_address_id) {
        throw new HttpException(FOOD_MESSAGES.DELIVERY_ADDRESS_REQUIRED, HttpStatus.BAD_REQUEST);
      }
      // ConsumerApp checkout uses Razorpay gateway only (ChangePay COD claim is not offered).
      if (body.payment_type && body.payment_type !== FoodPaymentType.RAZORPAY) {
        throw new HttpException(FOOD_MESSAGES.RAZORPAY_ONLY, HttpStatus.BAD_REQUEST);
      }
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        method: "POST",
        path: "/api/v1/orders/",
        vendorJwt,
        appName: true,
        body: {
          business_id: body.business_id,
          checkout_id: body.checkout_id,
          order_type: CHANGEPAY_ORDER_TYPE_PRODUCT,
          delivery_type: body.delivery_type,
          payment_type: FoodPaymentType.RAZORPAY,
          order_items: body.order_items,
          delivery_address_id: body.delivery_address_id,
          customer_note: body.customer_note,
          promo_code: body.promo_code,
          table_number: body.table_number,
        },
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.createOrder businessId=${body.business_id} userId=${userId}`, "Could not place your order");
    }
  }

  async getOrder(userId: string, orderId: string) {
    try {
      this.logger.debug(`User ${userId} is loading order ${orderId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        path: `/api/v1/orders/${orderId}`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.getOrder orderId=${orderId} userId=${userId}`, "Could not load the order");
    }
  }

  async listOrders(userId: string, page = FOOD_DEFAULT_PAGE, pageSize = FOOD_DEFAULT_ORDERS_PAGE_SIZE) {
    try {
      this.logger.debug(`User ${userId} is listing orders page=${page} pageSize=${pageSize}`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        path: "/api/v1/orders/",
        vendorJwt,
        query: {
          page,
          page_size: this.clampPageSize(pageSize),
        },
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.listOrders userId=${userId}`, "Could not load your orders");
    }
  }

  async getRazorpayParams(userId: string, orderId: string) {
    try {
      this.logger.debug(`User ${userId} is loading Razorpay params for order ${orderId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        path: `/api/v1/orders/${orderId}/razorpay`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.getRazorpayParams orderId=${orderId} userId=${userId}`,
        "Could not load the payment details",
      );
    }
  }

  async createRazorpayCheckoutSession(userId: string, orderId: string): Promise<RazorpayCheckoutSession> {
    try {
      this.logger.debug(`User ${userId} is creating a Razorpay checkout session for order ${orderId}`);
      const params = (await this.getRazorpayParams(userId, orderId)) as Record<string, unknown>;
      if (!params || typeof params !== "object") {
        throw new HttpException(FOOD_MESSAGES.RAZORPAY_PARAMS_MISSING, HttpStatus.BAD_REQUEST);
      }
      const ticket = randomUUID();
      const payload: RazorpayCheckoutTicket = { orderId, params };
      await this.redis.set(`${RAZORPAY_CHECKOUT_CACHE_KEY_PREFIX}${ticket}`, payload, RAZORPAY_CHECKOUT_TTL_SECONDS);
      return {
        ticket,
        orderId,
        checkoutPath: `${RAZORPAY_CHECKOUT_PAGE_PATH_PREFIX}${ticket}`,
        params,
      };
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.createRazorpayCheckoutSession orderId=${orderId} userId=${userId}`,
        "Could not start the payment checkout",
      );
    }
  }

  async renderRazorpayCheckoutHtml(ticket: string): Promise<string> {
    try {
      this.logger.debug("Rendering a hosted Razorpay checkout page");
      const cached = await this.redis.get<RazorpayCheckoutTicket>(`${RAZORPAY_CHECKOUT_CACHE_KEY_PREFIX}${ticket}`);
      if (!cached?.params) {
        throw new HttpException(FOOD_MESSAGES.CHECKOUT_SESSION_INVALID, HttpStatus.NOT_FOUND);
      }
      return buildRazorpayCheckoutHtml(cached);
    } catch (error) {
      rethrowServiceError(error, this.logger, "FoodService.renderRazorpayCheckoutHtml", "Could not open the payment page");
    }
  }

  async claimCodPayment(userId: string, orderId: string) {
    try {
      this.logger.debug(`User ${userId} is claiming COD payment for order ${orderId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        method: "POST",
        path: `/api/v1/orders/${orderId}/payment`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.claimCodPayment orderId=${orderId} userId=${userId}`,
        "Could not confirm cash payment for the order",
      );
    }
  }

  async cancelCheckout(userId: string, orderId: string) {
    try {
      this.logger.debug(`User ${userId} is cancelling checkout for order ${orderId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return await this.changepay.request({
        method: "POST",
        path: `/api/v1/orders/${orderId}/cancel`,
        vendorJwt,
        body: { checkout: true },
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.cancelCheckout orderId=${orderId} userId=${userId}`, "Could not cancel the checkout");
    }
  }

  private clampPageSize(pageSize: number): number {
    return Math.min(pageSize, CHANGEPAY_MAX_PAGE_SIZE);
  }

  private async vendorJwt(userId: string): Promise<string> {
    try {
      this.logger.debug(`Resolving ChangePay session for user ${userId}`);
      this.changepay.requireConfigured();
      const tenantId = this.tenantContext.getTenantId();
      const cacheKey = `${VENDOR_JWT_CACHE_KEY_PREFIX}${tenantId}:${userId}`;
      const cached = await this.redis.get<string>(cacheKey);
      if (cached) {
        return cached;
      }

      const contact = await this.users.getFoodCustomerContact(userId);
      const response = await this.changepay.request<ChangePayExternalLoginResponse>({
        method: "POST",
        path: "/api/v1/auth/external/customer",
        body: {
          phone: contact.phone,
          third_party_id: this.changepay.thirdPartyId,
          external_token: this.changepay.externalToken,
          profile_name: contact.profileName,
        },
      });

      const token = extractExternalLoginToken(response);
      if (!token) {
        this.logger.error(`ChangePay external login returned no token for user ${userId}`);
        throw new HttpException(FOOD_MESSAGES.COMMERCE_SESSION_FAILED, HttpStatus.BAD_REQUEST);
      }

      await this.redis.set(cacheKey, token, VENDOR_JWT_TTL_SECONDS);
      return token;
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.vendorJwt userId=${userId}`, "Could not start your campus commerce session");
    }
  }
}
