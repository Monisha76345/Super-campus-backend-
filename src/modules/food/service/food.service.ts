import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { rethrowServiceError } from "src/core/common/http/service-error";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { RedisService } from "src/core/redis/redis.service";
import { UserService } from "src/modules/user/service/user.service";
import { CreateFoodAddressReqDto, UpdateFoodAddressReqDto } from "../dto/request/create-address.req.dto";
import { CreateFoodOrderReqDto } from "../dto/request/create-food-order.req.dto";
import { UpdateFoodCartReqDto } from "../dto/request/update-cart.req.dto";
import { VENDOR_JWT_TTL_SECONDS } from "../constants/food.constants";
import type { ExternalLoginResponse } from "../types/food.types";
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

  status() {
    try {
      return {
        enabled: this.changepay.isConfigured(),
        clusterId: this.changepay.isConfigured() ? this.changepay.clusterId : null,
      };
    } catch (error) {
      rethrowServiceError(error, this.logger, "FoodService.status", "Could not load food ordering status");
    }
  }

  async listBusinesses(userId: string, searchQuery?: string, page = 1, pageSize = 20) {
    try {
      this.logger.debug(`listBusinesses userId=${userId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        path: "/api/v1/businesses/",
        vendorJwt,
        query: {
          cluster_id: this.changepay.clusterId,
          search_query: searchQuery,
          page,
          page_size: Math.min(pageSize, 100),
        },
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.listBusinesses userId=${userId}`,
        "Could not load campus food businesses",
      );
    }
  }

  async getBusiness(userId: string, businessId: string) {
    try {
      this.logger.debug(`getBusiness userId=${userId} businessId=${businessId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        path: `/api/v1/businesses/${businessId}`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.getBusiness userId=${userId} businessId=${businessId}`,
        "Could not load the food business",
      );
    }
  }

  async getBusinessOpen(userId: string, businessId: string) {
    try {
      this.logger.debug(`getBusinessOpen userId=${userId} businessId=${businessId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        path: `/api/v1/businesses/${businessId}/open`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.getBusinessOpen userId=${userId} businessId=${businessId}`,
        "Could not check whether the food business is open",
      );
    }
  }

  async listCategories(userId: string, businessId: string) {
    try {
      this.logger.debug(`listCategories userId=${userId} businessId=${businessId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        path: `/api/v1/businesses/${businessId}/catalog/categories`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.listCategories userId=${userId} businessId=${businessId}`,
        "Could not load menu categories",
      );
    }
  }

  async listProducts(userId: string, businessId: string, page = 1, pageSize = 20, filter?: string) {
    try {
      this.logger.debug(`listProducts userId=${userId} businessId=${businessId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        path: `/api/v1/businesses/${businessId}/catalog/products`,
        vendorJwt,
        query: {
          page,
          page_size: Math.min(pageSize, 100),
          filter,
          in_stock: true,
        },
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.listProducts userId=${userId} businessId=${businessId}`,
        "Could not load menu products",
      );
    }
  }

  async listCategoryProducts(
    userId: string,
    businessId: string,
    categoryId: number,
    page = 1,
    pageSize = 20,
  ) {
    try {
      this.logger.debug(`listCategoryProducts userId=${userId} businessId=${businessId} categoryId=${categoryId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        path: `/api/v1/businesses/${businessId}/catalog/categories/${categoryId}/products`,
        vendorJwt,
        query: {
          page,
          page_size: Math.min(pageSize, 100),
        },
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.listCategoryProducts userId=${userId} businessId=${businessId} categoryId=${categoryId}`,
        "Could not load products in this category",
      );
    }
  }

  async getProduct(userId: string, businessId: string, productId: number) {
    try {
      this.logger.debug(`getProduct userId=${userId} businessId=${businessId} productId=${productId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        path: `/api/v1/businesses/${businessId}/catalog/products/${productId}`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.getProduct userId=${userId} businessId=${businessId} productId=${productId}`,
        "Could not load the product",
      );
    }
  }

  async listSkuAddons(userId: string, businessId: string, skuId: number, page = 1) {
    try {
      this.logger.debug(`listSkuAddons userId=${userId} businessId=${businessId} skuId=${skuId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        path: `/api/v1/businesses/${businessId}/catalog/skus/${skuId}/addons_list`,
        vendorJwt,
        query: { page, page_size: 50 },
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.listSkuAddons userId=${userId} businessId=${businessId} skuId=${skuId}`,
        "Could not load add-ons for this item",
      );
    }
  }

  async listAddresses(userId: string) {
    try {
      this.logger.debug(`listAddresses userId=${userId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        path: "/api/v1/addresses/",
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.listAddresses userId=${userId}`,
        "Could not load your delivery addresses",
      );
    }
  }

  async createAddress(userId: string, body: CreateFoodAddressReqDto) {
    try {
      this.logger.debug(`createAddress userId=${userId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        method: "POST",
        path: "/api/v1/addresses/",
        vendorJwt,
        body,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.createAddress userId=${userId}`,
        "Could not create the delivery address",
      );
    }
  }

  async updateAddress(userId: string, addressId: string, body: UpdateFoodAddressReqDto) {
    try {
      this.logger.debug(`updateAddress userId=${userId} addressId=${addressId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        method: "PATCH",
        path: `/api/v1/addresses/${addressId}`,
        vendorJwt,
        body,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.updateAddress userId=${userId} addressId=${addressId}`,
        "Could not update the delivery address",
      );
    }
  }

  async deleteAddress(userId: string, addressId: string) {
    try {
      this.logger.debug(`deleteAddress userId=${userId} addressId=${addressId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        method: "DELETE",
        path: `/api/v1/addresses/${addressId}`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.deleteAddress userId=${userId} addressId=${addressId}`,
        "Could not delete the delivery address",
      );
    }
  }

  async updateCart(userId: string, body: UpdateFoodCartReqDto) {
    try {
      this.logger.debug(`updateCart userId=${userId}`);
      if (body.delivery_type === "DA_DELIVERY" && !body.delivery_address_id) {
        throw new HttpException("delivery_address_id is required for delivery orders", HttpStatus.BAD_REQUEST);
      }
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        method: "PUT",
        path: "/api/v1/orders/cart",
        vendorJwt,
        body: {
          business_id: body.business_id,
          order_type: "PRODUCT",
          delivery_type: body.delivery_type,
          order_items: body.order_items,
          delivery_address_id: body.delivery_address_id,
          customer_note: body.customer_note,
        },
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.updateCart userId=${userId}`, "Could not update your cart");
    }
  }

  async getCart(userId: string) {
    try {
      this.logger.debug(`getCart userId=${userId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        path: "/api/v1/orders/cart",
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.getCart userId=${userId}`, "Could not load your cart");
    }
  }

  async clearCart(userId: string) {
    try {
      this.logger.debug(`clearCart userId=${userId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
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
      this.logger.debug(`createOrder userId=${userId}`);
      if (body.delivery_type === "DA_DELIVERY" && !body.delivery_address_id) {
        throw new HttpException("delivery_address_id is required for delivery orders", HttpStatus.BAD_REQUEST);
      }
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        method: "POST",
        path: "/api/v1/orders/",
        vendorJwt,
        appName: true,
        body: {
          business_id: body.business_id,
          checkout_id: body.checkout_id,
          order_type: "PRODUCT",
          delivery_type: body.delivery_type,
          payment_type: body.payment_type,
          order_items: body.order_items,
          delivery_address_id: body.delivery_address_id,
          customer_note: body.customer_note,
          promo_code: body.promo_code,
          table_number: body.table_number,
        },
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.createOrder userId=${userId}`, "Could not place your food order");
    }
  }

  async getOrder(userId: string, orderId: string) {
    try {
      this.logger.debug(`getOrder userId=${userId} orderId=${orderId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        path: `/api/v1/orders/${orderId}`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.getOrder userId=${userId} orderId=${orderId}`,
        "Could not load the food order",
      );
    }
  }

  async listOrders(userId: string, page = 1, pageSize = 10) {
    try {
      this.logger.debug(`listOrders userId=${userId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        path: "/api/v1/orders/",
        vendorJwt,
        query: {
          page,
          page_size: Math.min(pageSize, 100),
        },
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `FoodService.listOrders userId=${userId}`, "Could not load your food orders");
    }
  }

  async getRazorpayParams(userId: string, orderId: string) {
    try {
      this.logger.debug(`getRazorpayParams userId=${userId} orderId=${orderId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        path: `/api/v1/orders/${orderId}/razorpay`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.getRazorpayParams userId=${userId} orderId=${orderId}`,
        "Could not load Razorpay checkout details",
      );
    }
  }

  async claimCodPayment(userId: string, orderId: string) {
    try {
      this.logger.debug(`claimCodPayment userId=${userId} orderId=${orderId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        method: "POST",
        path: `/api/v1/orders/${orderId}/payment`,
        vendorJwt,
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.claimCodPayment userId=${userId} orderId=${orderId}`,
        "Could not claim cash on delivery for this order",
      );
    }
  }

  async cancelCheckout(userId: string, orderId: string) {
    try {
      this.logger.debug(`cancelCheckout userId=${userId} orderId=${orderId}`);
      const vendorJwt = await this.vendorJwt(userId);
      return this.changepay.request({
        method: "POST",
        path: `/api/v1/orders/${orderId}/cancel`,
        vendorJwt,
        body: { checkout: true },
      });
    } catch (error) {
      rethrowServiceError(
        error,
        this.logger,
        `FoodService.cancelCheckout userId=${userId} orderId=${orderId}`,
        "Could not cancel checkout for this order",
      );
    }
  }

  private async vendorJwt(userId: string): Promise<string> {
    this.changepay.requireConfigured();
    const tenantId = this.tenantContext.getTenantId();
    const cacheKey = `changepay:vendor-jwt:${tenantId}:${userId}`;
    const cached = await this.redis.get<string>(cacheKey);
    if (cached) {
      return cached;
    }

    const contact = await this.users.getFoodCustomerContact(userId);
    const response = await this.changepay.request<ExternalLoginResponse>({
      method: "POST",
      path: "/api/v1/auth/external/customer",
      body: {
        phone: contact.phone,
        third_party_id: this.changepay.thirdPartyId,
        external_token: this.changepay.externalToken,
        profile_name: contact.profileName,
      },
    });

    const token = [
      response?.token,
      response?.access_token,
      response?.jwt,
      response?.data?.token,
      response?.data?.access_token,
      response?.data?.jwt,
    ]
      .map((value) => (typeof value === "string" ? value.trim() : ""))
      .find(Boolean);
    if (!token) {
      this.logger.error(`ChangePay external login returned no token for user ${userId}`);
      throw new HttpException("Unable to start food ordering session", HttpStatus.BAD_REQUEST);
    }

    await this.redis.set(cacheKey, token, VENDOR_JWT_TTL_SECONDS);
    return token;
  }
}