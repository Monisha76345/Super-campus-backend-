import type { SchemaObject } from "@nestjs/swagger/dist/interfaces/open-api-spec.interface";

export const VENDOR_JWT_TTL_SECONDS = 6 * 60 * 60;

export const RAZORPAY_CHECKOUT_TTL_SECONDS = 10 * 60;

export const FOOD_DEFAULT_PAGE = 1;

export const FOOD_DEFAULT_PAGE_SIZE = 20;

export const FOOD_DEFAULT_ORDERS_PAGE_SIZE = 10;

export const CHANGEPAY_MAX_PAGE_SIZE = 100;

export const CHANGEPAY_ADDONS_PAGE_SIZE = 50;

export const CHANGEPAY_REQUEST_TIMEOUT_MS = 30000;

export const CHANGEPAY_DEFAULT_APP_NAME = "SuperCampus";

export const CHANGEPAY_ORDER_TYPE_PRODUCT = "PRODUCT";

export const VENDOR_JWT_CACHE_KEY_PREFIX = "changepay:vendor-jwt:";

export const RAZORPAY_CHECKOUT_CACHE_KEY_PREFIX = "changepay:rzp-checkout:";

export const RAZORPAY_CHECKOUT_PAGE_PATH_PREFIX = "/food/public/razorpay-checkout/";

export const FOOD_MESSAGES = {
  CHANGEPAY_NOT_CONFIGURED:
    "ChangePay commerce is not configured. Set CHANGEPAY_BASE_URL, CHANGEPAY_THIRD_PARTY_ID, CHANGEPAY_EXTERNAL_TOKEN, and CHANGEPAY_CLUSTER_ID.",
  CHANGEPAY_UNREACHABLE: "Unable to reach ChangePay commerce services",
  CHANGEPAY_REQUEST_REJECTED: "Campus commerce could not complete this request. Please try again.",
  CHANGEPAY_TIMED_OUT: "ChangePay request timed out",
  DELIVERY_ADDRESS_REQUIRED: "delivery_address_id is required for delivery orders",
  RAZORPAY_ONLY: "Only Razorpay online payment is supported for campus dining",
  RAZORPAY_PARAMS_MISSING: "Razorpay checkout params were not returned for this order",
  CHECKOUT_SESSION_INVALID: "Checkout session expired or invalid. Return to the app and try again.",
  COMMERCE_SESSION_FAILED: "Unable to start ChangePay commerce session",
} as const;

export const FOOD_API_ERROR_DESCRIPTIONS = {
  BAD_REQUEST:
    "Validation failed, or the student has no usable campus mobile number to start a ChangePay session",
  NOT_CONFIGURED: "ChangePay commerce is not configured on this server",
  PROVIDER_FAILED: "ChangePay could not be reached or rejected the request",
  CHECKOUT_TICKET_INVALID: "The checkout ticket has expired or does not exist",
} as const;

export const CHANGEPAY_PASSTHROUGH_RESPONSE_SCHEMA: SchemaObject = {
  type: "object",
  additionalProperties: true,
  description: "ChangePay payload forwarded unchanged; the app does not read these fields",
};

export const HTTP_DEFAULT_PORT = 80;

export const HTTPS_DEFAULT_PORT = 443;
