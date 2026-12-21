export const DEFAULT_CAMPUS_MEMBER_NAME = "Campus Member";
export const DEFAULT_PROJECT_DURATION = "3 - 6 Months";
export const DEFAULT_PROJECT_LOCATION = "NMIT North Campus";
export const DEFAULT_PROJECT_DOCUMENT_NAME = "document.pdf";
export const DEFAULT_CONTRIBUTION_PAYMENT_METHOD = "CAMPUS_PAY";

export const FUNDING_AMOUNT_PATTERN = /₹?\s*([\d,]+)/;
export const THOUSANDS_SEPARATOR_PATTERN = /,/g;

export const ORDER_ID_PREFIX = "ORDER_";
export const TRANSACTION_ID_PREFIX = "TXN_";
export const TRANSACTION_ID_SUFFIX_MIN = 1000;
export const TRANSACTION_ID_SUFFIX_RANGE = 9000;

export const MINE_FILTER_TRUE_VALUES: readonly string[] = ["true", "1"];

export const PROJECT_APPLICATION_NOTIFICATION_TITLE = "New project application";
export const PROJECT_NOTIFICATION_SCREEN = "projects";

export const PROJECT_STATUS_UPDATE_FORBIDDEN_MESSAGE = "Only the project creator or an admin can update project status";
export const PROJECT_DELETE_FORBIDDEN_MESSAGE = "Only the project creator or an admin can delete this project";
export const PROJECT_UPDATE_FORBIDDEN_MESSAGE = "Only the project creator or an admin can edit this project";
export const CONTRIBUTION_AMOUNT_INVALID_MESSAGE = "Contribution amount must be greater than zero";
export const ROLE_APPLIED_REQUIRED_MESSAGE = "Role applied is required";

export function projectNotFoundMessage(projectId: string): string {
  return `Project with ID ${projectId} not found`;
}
