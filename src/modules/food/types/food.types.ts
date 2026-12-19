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

export type RazorpayCheckoutSession = {
  ticket: string;
  orderId: string;
  checkoutPath: string;
  params: Record<string, unknown>;
};

export type FoodStatus = {
  enabled: boolean;
  clusterId: string | null;
};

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
