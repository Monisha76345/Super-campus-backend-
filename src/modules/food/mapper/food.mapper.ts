import { FoodAddressResDto, FoodGeoAddressResDto } from "../dto/response/food-address.res.dto";
import { FoodBusinessPaymentInfoResDto, FoodBusinessResDto } from "../dto/response/food-business.res.dto";
import { FoodCartItemResDto, FoodCartResDto } from "../dto/response/food-cart.res.dto";
import { FoodOrderPaymentInfoResDto, FoodOrderResDto } from "../dto/response/food-order.res.dto";
import { FoodProductPageResDto } from "../dto/response/food-product-page.res.dto";
import { FoodProductResDto, FoodSkuResDto } from "../dto/response/food-product.res.dto";
import { FoodRazorpayCheckoutSessionResDto } from "../dto/response/food-razorpay-checkout-session.res.dto";
import { FoodRazorpayParamsResDto, FoodRazorpayPrefillResDto } from "../dto/response/food-razorpay-params.res.dto";
import { FoodStatusResDto } from "../dto/response/food-status.res.dto";
import {
  asChangePayRecord,
  isChangePayRecord,
  readArray,
  readBoolean,
  readBooleanRecord,
  readNullableString,
  readNumber,
  readString,
} from "../helpers/changepay-payload.helper";
import {
  ChangePayList,
  ChangePayRecord,
  ChangePayPage,
  FoodAddressListResult,
  FoodBusinessListResult,
  FoodOrderListResult,
  FoodProductListResult,
} from "../types/food.types";

export class FoodMapper {
  static toStatusResponse(enabled: boolean, clusterId: string): FoodStatusResDto {
    return {
      enabled,
      clusterId: enabled ? clusterId : null,
    };
  }

  static toBusinessListResponse(payload: unknown): FoodBusinessListResult {
    return FoodMapper.toList(payload, FoodMapper.toBusinessResponse);
  }

  static toBusinessResponse(payload: unknown): FoodBusinessResDto {
    const business = asChangePayRecord(payload);
    return {
      business_id: readString(business.business_id) ?? "",
      business_name: readString(business.business_name) ?? "",
      is_open: readBoolean(business.is_open),
      base_type: readString(business.base_type),
      has_delivery: readBoolean(business.has_delivery),
      has_self_pick_up: readBoolean(business.has_self_pick_up),
      has_dine_in: readBoolean(business.has_dine_in),
      description: readNullableString(business.description),
      address: business.address,
      images: business.images,
      payment_info: FoodMapper.toBusinessPaymentInfo(business.payment_info),
      cod_only: readBoolean(business.cod_only),
      pay_via_credit_only: readBoolean(business.pay_via_credit_only),
    };
  }

  static toProductPageResponse(payload: unknown): FoodProductPageResDto {
    const page = asChangePayRecord(payload);
    return {
      count: readNumber(page.count),
      next: readNullableString(page.next),
      previous: readNullableString(page.previous),
      results: (readArray(page.results) ?? []).map((product) => FoodMapper.toProductResponse(product)),
    };
  }

  static toProductResponse(payload: unknown): FoodProductResDto {
    const product = asChangePayRecord(payload);
    const skus = readArray(product.skus);
    return {
      ...product,
      product_id: readNumber(product.product_id) ?? 0,
      product_name: readString(product.product_name) ?? "",
      product_description: readNullableString(product.product_description),
      is_active: readBoolean(product.is_active),
      in_stock: readBoolean(product.in_stock),
      is_available: readBoolean(product.is_available),
      skus: skus?.map((sku) => FoodMapper.toSkuResponse(sku)),
      image_url: readNullableString(product.image_url),
    };
  }

  static toProductListResponse(payload: unknown): FoodProductListResult {
    return FoodMapper.toList(payload, FoodMapper.toProductResponse);
  }

  static toAddressListResponse(payload: unknown): FoodAddressListResult {
    return FoodMapper.toList(payload, FoodMapper.toAddressResponse);
  }

  static toAddressResponse(payload: unknown): FoodAddressResDto {
    const address = asChangePayRecord(payload);
    return {
      address_id: readString(address.address_id) ?? "",
      address_name: readString(address.address_name),
      pretty_address: readString(address.pretty_address),
      lat: readNumber(address.lat),
      lon: readNumber(address.lon),
      geo_addr: isChangePayRecord(address.geo_addr) ? FoodMapper.toGeoAddress(address.geo_addr) : undefined,
    };
  }

  static toCartResponse(payload: unknown): FoodCartResDto {
    const cart = asChangePayRecord(payload);
    return {
      cart_id: readString(cart.cart_id),
      business_id: readString(cart.business_id),
      cart_items: FoodMapper.toCartItems(cart.cart_items),
      item_total: readNumber(cart.item_total),
      other_charges: readNumber(cart.other_charges),
      delivery_charges: readNumber(cart.delivery_charges),
      offer_discount: readNumber(cart.offer_discount),
      product_discount: readNumber(cart.product_discount),
      platform_charge: readNumber(cart.platform_charge),
      order_total: readNumber(cart.order_total),
      errors: readArray(cart.errors),
    };
  }

  static toOrderListResponse(payload: unknown): FoodOrderListResult {
    return FoodMapper.toList(payload, FoodMapper.toOrderResponse);
  }

  static toOrderResponse(payload: unknown): FoodOrderResDto {
    const order = asChangePayRecord(payload);
    return {
      order_id: readString(order.order_id) ?? "",
      business_id: readString(order.business_id),
      business_name: readString(order.business_name),
      order_short_number: readString(order.order_short_number),
      order_status: readString(order.order_status),
      order_total: readNumber(order.order_total),
      delivery_type: readString(order.delivery_type),
      order_items: FoodMapper.toCartItems(order.order_items),
      payment_info: isChangePayRecord(order.payment_info)
        ? FoodMapper.toOrderPaymentInfo(order.payment_info)
        : undefined,
    };
  }

  static toRazorpayParamsResponse(payload: unknown): FoodRazorpayParamsResDto {
    const params = asChangePayRecord(payload);
    return {
      key: readString(params.key),
      amount: readNumber(params.amount),
      name: readString(params.name),
      order_id: readString(params.order_id),
      timeout: readNumber(params.timeout),
      currency: readString(params.currency),
      description: readString(params.description),
      prefill: isChangePayRecord(params.prefill) ? FoodMapper.toRazorpayPrefill(params.prefill) : undefined,
    };
  }

  static toRazorpayCheckoutSessionResponse(
    ticket: string,
    orderId: string,
    checkoutPath: string,
    params: unknown,
  ): FoodRazorpayCheckoutSessionResDto {
    return {
      ticket,
      orderId,
      checkoutPath,
      params: FoodMapper.toRazorpayParamsResponse(params),
    };
  }

  private static toList<TItem>(payload: unknown, mapItem: (item: unknown) => TItem): ChangePayList<TItem> {
    if (Array.isArray(payload)) {
      return payload.map((item) => mapItem(item));
    }
    const page = asChangePayRecord(payload);
    const mapped: ChangePayPage<TItem> = {
      count: readNumber(page.count),
      next: readNullableString(page.next),
      previous: readNullableString(page.previous),
      results: (readArray(page.results) ?? []).map((item) => mapItem(item)),
    };
    return mapped;
  }

  private static toBusinessPaymentInfo(payload: unknown): FoodBusinessPaymentInfoResDto | undefined {
    if (!isChangePayRecord(payload)) {
      return undefined;
    }
    return {
      can_pay_before_accept: readBoolean(payload.can_pay_before_accept),
      pay_before_order_v2: readBooleanRecord(payload.pay_before_order_v2),
    };
  }

  private static toSkuResponse(payload: unknown): FoodSkuResDto {
    const sku = asChangePayRecord(payload);
    return {
      ...sku,
      sku_id: readNumber(sku.sku_id) ?? 0,
      sku_code: readString(sku.sku_code),
      base_price: readNumber(sku.base_price),
      original_price: readNumber(sku.original_price),
      is_active: readBoolean(sku.is_active),
      in_stock: readBoolean(sku.in_stock),
      image_url: readNullableString(sku.image_url),
    };
  }

  private static toGeoAddress(geo: ChangePayRecord): FoodGeoAddressResDto {
    return {
      house: readString(geo.house),
      city: readString(geo.city),
      state: readString(geo.state),
      pincode: readString(geo.pincode),
      landmark: readString(geo.landmark),
    };
  }

  private static toCartItems(payload: unknown): FoodCartItemResDto[] | undefined {
    return readArray(payload)?.map((item) => {
      const line = asChangePayRecord(item);
      return {
        sku_id: readNumber(line.sku_id) ?? 0,
        quantity: readNumber(line.quantity) ?? 0,
        unit_price: readNumber(line.unit_price),
        product_name: readString(line.product_name),
      };
    });
  }

  private static toOrderPaymentInfo(payment: ChangePayRecord): FoodOrderPaymentInfoResDto {
    return {
      status: readString(payment.status),
      payment_type: readString(payment.payment_type),
      amount: readNumber(payment.amount),
      razorpay_params: isChangePayRecord(payment.razorpay_params)
        ? FoodMapper.toRazorpayParamsResponse(payment.razorpay_params)
        : undefined,
    };
  }

  private static toRazorpayPrefill(prefill: ChangePayRecord): FoodRazorpayPrefillResDto {
    return {
      contact: readNullableString(prefill.contact),
      email: readNullableString(prefill.email),
      name: readNullableString(prefill.name),
    };
  }
}
