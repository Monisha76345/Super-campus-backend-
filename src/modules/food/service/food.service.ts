import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "crypto";
import { TenantContextService } from "src/core/tenant/tenant-context.service";
import { RedisService } from "src/core/redis/redis.service";
import { UserService } from "src/modules/user/service/user.service";
import { CreateFoodAddressReqDto, UpdateFoodAddressReqDto } from "../dto/request/create-address.req.dto";
import { CreateFoodOrderReqDto } from "../dto/request/create-food-order.req.dto";
import { UpdateFoodCartReqDto } from "../dto/request/update-cart.req.dto";
import { ChangePayClientService } from "./changepay-client.service";

const VENDOR_JWT_TTL_SECONDS = 6 * 60 * 60;
const RAZORPAY_CHECKOUT_TTL_SECONDS = 10 * 60;

interface RazorpayCheckoutTicket {
  orderId: string;
  params: Record<string, unknown>;
}

interface ExternalLoginResponse {
  token?: string;
  access_token?: string;
  jwt?: string;
  data?: {
    token?: string;
    access_token?: string;
    jwt?: string;
    profile_name?: string;
  };
}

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
    return {
      enabled: this.changepay.isConfigured(),
      clusterId: this.changepay.isConfigured() ? this.changepay.clusterId : null,
    };
  }

  async listBusinesses(userId: string, searchQuery?: string, page = 1, pageSize = 20) {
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
  }

  async getBusiness(userId: string, businessId: string) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      path: `/api/v1/businesses/${businessId}`,
      vendorJwt,
    });
  }

  async getBusinessOpen(userId: string, businessId: string) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      path: `/api/v1/businesses/${businessId}/open`,
      vendorJwt,
    });
  }

  async listCategories(userId: string, businessId: string) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      path: `/api/v1/businesses/${businessId}/catalog/categories`,
      vendorJwt,
    });
  }

  async listProducts(userId: string, businessId: string, page = 1, pageSize = 20, filter?: string) {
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
  }

  async listCategoryProducts(
    userId: string,
    businessId: string,
    categoryId: number,
    page = 1,
    pageSize = 20,
  ) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      path: `/api/v1/businesses/${businessId}/catalog/categories/${categoryId}/products`,
      vendorJwt,
      query: {
        page,
        page_size: Math.min(pageSize, 100),
      },
    });
  }

  async getProduct(userId: string, businessId: string, productId: number) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      path: `/api/v1/businesses/${businessId}/catalog/products/${productId}`,
      vendorJwt,
    });
  }

  async listSkuAddons(userId: string, businessId: string, skuId: number, page = 1) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      path: `/api/v1/businesses/${businessId}/catalog/skus/${skuId}/addons_list`,
      vendorJwt,
      query: { page, page_size: 50 },
    });
  }

  async listAddresses(userId: string) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      path: "/api/v1/addresses/",
      vendorJwt,
    });
  }

  async createAddress(userId: string, body: CreateFoodAddressReqDto) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      method: "POST",
      path: "/api/v1/addresses/",
      vendorJwt,
      body,
    });
  }

  async updateAddress(userId: string, addressId: string, body: UpdateFoodAddressReqDto) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      method: "PATCH",
      path: `/api/v1/addresses/${addressId}`,
      vendorJwt,
      body,
    });
  }

  async deleteAddress(userId: string, addressId: string) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      method: "DELETE",
      path: `/api/v1/addresses/${addressId}`,
      vendorJwt,
    });
  }

  async updateCart(userId: string, body: UpdateFoodCartReqDto) {
    if (body.delivery_type === "DA_DELIVERY" && !body.delivery_address_id) {
      throw new BadRequestException("delivery_address_id is required for delivery orders");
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
  }

  async getCart(userId: string) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      path: "/api/v1/orders/cart",
      vendorJwt,
    });
  }

  async clearCart(userId: string) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      method: "DELETE",
      path: "/api/v1/orders/cart",
      vendorJwt,
    });
  }

  async createOrder(userId: string, body: CreateFoodOrderReqDto) {
    if (body.delivery_type === "DA_DELIVERY" && !body.delivery_address_id) {
      throw new BadRequestException("delivery_address_id is required for delivery orders");
    }
    // ConsumerApp checkout uses Razorpay gateway only (ChangePay COD claim is not offered).
    if (body.payment_type && body.payment_type !== "RAZORPAY") {
      throw new BadRequestException("Only Razorpay online payment is supported for campus dining");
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
        payment_type: "RAZORPAY",
        order_items: body.order_items,
        delivery_address_id: body.delivery_address_id,
        customer_note: body.customer_note,
        promo_code: body.promo_code,
        table_number: body.table_number,
      },
    });
  }

  async getOrder(userId: string, orderId: string) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      path: `/api/v1/orders/${orderId}`,
      vendorJwt,
    });
  }

  async listOrders(userId: string, page = 1, pageSize = 10) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      path: "/api/v1/orders/",
      vendorJwt,
      query: {
        page,
        page_size: Math.min(pageSize, 100),
      },
    });
  }

  async getRazorpayParams(userId: string, orderId: string) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      path: `/api/v1/orders/${orderId}/razorpay`,
      vendorJwt,
    });
  }

  async createRazorpayCheckoutSession(userId: string, orderId: string) {
    const params = (await this.getRazorpayParams(userId, orderId)) as Record<string, unknown>;
    if (!params || typeof params !== "object") {
      throw new BadRequestException("Razorpay checkout params were not returned for this order");
    }
    const ticket = randomUUID();
    const payload: RazorpayCheckoutTicket = { orderId, params };
    await this.redis.set(
      `changepay:rzp-checkout:${ticket}`,
      payload,
      RAZORPAY_CHECKOUT_TTL_SECONDS,
    );
    return {
      ticket,
      orderId,
      checkoutPath: `/food/public/razorpay-checkout/${ticket}`,
      params,
    };
  }

  async renderRazorpayCheckoutHtml(ticket: string): Promise<string> {
    const cached = await this.redis.get<RazorpayCheckoutTicket>(`changepay:rzp-checkout:${ticket}`);
    if (!cached?.params) {
      throw new NotFoundException("Checkout session expired or invalid. Return to the app and try again.");
    }

    const params = cached.params;
    const key = String(params.key || "");
    const amount = Number(params.amount || 0);
    const orderId = String(params.order_id || "");
    const name = String(params.name || "Campus dining");
    const currency = String(params.currency || "INR");
    const description = String(params.description || "SuperCampus food order");
    const prefill =
      params.prefill && typeof params.prefill === "object"
        ? (params.prefill as Record<string, unknown>)
        : {};
    const contact = prefill.contact != null ? String(prefill.contact) : "";
    const email = prefill.email != null ? String(prefill.email) : "";
    const prefillName = prefill.name != null ? String(prefill.name) : "";

    const escapeJson = (value: unknown) =>
      JSON.stringify(value ?? null)
        .replace(/</g, "\\u003c")
        .replace(/>/g, "\\u003e")
        .replace(/&/g, "\\u0026");

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Pay with Razorpay</title>
  <style>
    body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#080B11;color:#F8FAFC;display:flex;min-height:100vh;align-items:center;justify-content:center}
    .card{max-width:420px;padding:28px 22px;border:1px solid #1E293B;border-radius:16px;background:#0F172A;text-align:center}
    h1{font-size:20px;margin:0 0 8px}
    p{color:#94A3B8;font-size:14px;line-height:1.5;margin:0 0 18px}
    button{background:#2563EB;color:#fff;border:0;border-radius:12px;padding:14px 18px;font-weight:700;font-size:15px;width:100%;cursor:pointer}
    .hint{margin-top:14px;font-size:12px;color:#64748B}
  </style>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
</head>
<body>
  <div class="card">
    <h1>Complete payment</h1>
    <p>Secure Razorpay checkout for your campus food order. Do not close this window until payment finishes.</p>
    <button id="pay" type="button">Pay now</button>
    <p class="hint">You will return to SuperCampus after payment.</p>
  </div>
  <script>
    (function () {
      var options = {
        key: ${escapeJson(key)},
        amount: ${escapeJson(amount)},
        currency: ${escapeJson(currency)},
        name: ${escapeJson(name)},
        description: ${escapeJson(description)},
        order_id: ${escapeJson(orderId)},
        prefill: {
          contact: ${escapeJson(contact)},
          email: ${escapeJson(email)},
          name: ${escapeJson(prefillName)}
        },
        theme: { color: "#2563EB" },
        handler: function (response) {
          var q = new URLSearchParams({
            status: "success",
            payment_id: response.razorpay_payment_id || "",
            order_id: response.razorpay_order_id || "",
            signature: response.razorpay_signature || "",
            cp_order_id: ${escapeJson(cached.orderId)}
          });
          window.location.href = "supercampus://food-payment?" + q.toString();
        },
        modal: {
          ondismiss: function () {
            window.location.href = "supercampus://food-payment?status=dismissed&cp_order_id=" + encodeURIComponent(${escapeJson(cached.orderId)});
          }
        }
      };
      function openCheckout() {
        try {
          var rzp = new Razorpay(options);
          rzp.open();
        } catch (err) {
          document.body.innerHTML = "<div class='card'><h1>Checkout error</h1><p>" + String(err) + "</p></div>";
        }
      }
      document.getElementById("pay").addEventListener("click", openCheckout);
      openCheckout();
    })();
  </script>
</body>
</html>`;
  }

  async claimCodPayment(userId: string, orderId: string) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      method: "POST",
      path: `/api/v1/orders/${orderId}/payment`,
      vendorJwt,
    });
  }

  async cancelCheckout(userId: string, orderId: string) {
    const vendorJwt = await this.vendorJwt(userId);
    return this.changepay.request({
      method: "POST",
      path: `/api/v1/orders/${orderId}/cancel`,
      vendorJwt,
      body: { checkout: true },
    });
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
      throw new BadRequestException("Unable to start ChangePay commerce session");
    }

    await this.redis.set(cacheKey, token, VENDOR_JWT_TTL_SECONDS);
    return token;
  }
}
