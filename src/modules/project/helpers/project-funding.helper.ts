import {
  FUNDING_AMOUNT_PATTERN,
  ORDER_ID_PREFIX,
  THOUSANDS_SEPARATOR_PATTERN,
  TRANSACTION_ID_PREFIX,
  TRANSACTION_ID_SUFFIX_MIN,
  TRANSACTION_ID_SUFFIX_RANGE,
} from "../constants/project.constants";
import { ProjectSupportReqDto } from "../dto/request/create-project.req.dto";

export function resolveFundingTarget(
  fundingTarget: number | undefined,
  supportNeeds: ProjectSupportReqDto[] | undefined,
): number {
  let target = Number(fundingTarget) || 0;
  if (target || !supportNeeds) return target;
  for (const support of supportNeeds) {
    if (!support.fundingDetails) continue;
    const match = support.fundingDetails.match(FUNDING_AMOUNT_PATTERN);
    if (match && match[1]) {
      const amount = parseFloat(match[1].replace(THOUSANDS_SEPARATOR_PATTERN, ""));
      if (!isNaN(amount) && amount > target) target = amount;
    }
  }
  return target;
}

export function buildOrderId(now: number): string {
  return `${ORDER_ID_PREFIX}${now}`;
}

export function buildTransactionId(now: number): string {
  const suffix = Math.floor(TRANSACTION_ID_SUFFIX_MIN + Math.random() * TRANSACTION_ID_SUFFIX_RANGE);
  return `${TRANSACTION_ID_PREFIX}${now}_${suffix}`;
}
