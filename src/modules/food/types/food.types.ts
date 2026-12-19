import type { FoodAddressResDto } from "../dto/response/food-address.res.dto";
import type { FoodBusinessResDto } from "../dto/response/food-business.res.dto";
import type { FoodOrderResDto } from "../dto/response/food-order.res.dto";
import type { FoodProductResDto } from "../dto/response/food-product.res.dto";

export type ChangePayHttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ChangePayRequestOptions = {
  method?: ChangePayHttpMethod;
  path: string;
  vendorJwt?: string;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  appName?: boolean;
};

export type ChangePayRawResponse = {
  status: number;
  statusText: string;
  text: string;
};

export type RazorpayCheckoutTicket = {
  orderId: string;
  params: Record<string, unknown>;
};

export type ChangePayRecord = Record<string, unknown>;

/** ChangePay list endpoints answer either a bare array or a DRF-style page; the app accepts both. */
export type ChangePayPage<TItem> = {
  count?: number;
  next?: string | null;
  previous?: string | null;
  results: TItem[];
};

export type ChangePayList<TItem> = TItem[] | ChangePayPage<TItem>;

export type FoodBusinessListResult = ChangePayList<FoodBusinessResDto>;

export type FoodAddressListResult = ChangePayList<FoodAddressResDto>;

export type FoodOrderListResult = ChangePayList<FoodOrderResDto>;

export type FoodProductListResult = ChangePayList<FoodProductResDto>;

/** Endpoints whose ChangePay payload the app does not read; forwarded unchanged. */
export type ChangePayPassthroughPayload = unknown;

export type ChangePayExternalLoginResponse = {
  token?: string;
  access_token?: string;
  jwt?: string;
  data?: {
    token?: string;
    access_token?: string;
    jwt?: string;
    profile_name?: string;
  };
};
