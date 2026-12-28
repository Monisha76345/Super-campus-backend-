export const STORE_DEFAULT_PAGE = 1;

export const STORE_DEFAULT_PAGE_SIZE = 20;

export const STORE_DEFAULT_ORDERS_PAGE_SIZE = 10;

export const STORE_API_ERROR_DESCRIPTIONS = {
  BAD_REQUEST:
    "Validation failed, or the student has no usable campus mobile number to start a ChangePay session",
  NOT_CONFIGURED: "ChangePay commerce is not configured on this server",
  PROVIDER_FAILED: "ChangePay could not be reached or rejected the request",
} as const;
