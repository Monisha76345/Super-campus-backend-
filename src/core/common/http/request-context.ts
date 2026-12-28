import { AsyncLocalStorage } from "async_hooks";
import { RequestContextState } from "../types/http.types";

const requestContextStorage = new AsyncLocalStorage<RequestContextState>();

export function runWithRequestContext<T>(state: RequestContextState, fn: () => T): T {
  return requestContextStorage.run(state, fn);
}

export function getCorrelationId(): string | undefined {
  return requestContextStorage.getStore()?.correlationId;
}
