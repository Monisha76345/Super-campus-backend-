export type ExternalLoginResponse = {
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

export type RazorpayCheckoutTicket = {
  orderId: string;
  params: Record<string, unknown>;
};

export type ChangePayHttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ChangePayRequestOptions = {
  method?: ChangePayHttpMethod;
  path: string;
  vendorJwt?: string;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  appName?: boolean;
};

export type ChangePayRawHttpResponse = {
  status: number;
  statusText: string;
  text: string;
};