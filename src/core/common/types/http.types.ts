import { JwtPayload } from "../decorators/current-user.decorator";

export type RequestContextState = {
  correlationId: string;
};

export type ResolvedError = {
  status: number;
  message: string;
  details: string[] | null;
};

export type LoggedRequest = {
  method: string;
  originalUrl: string;
  user?: JwtPayload;
  headers: Record<string, string | string[] | undefined>;
};
