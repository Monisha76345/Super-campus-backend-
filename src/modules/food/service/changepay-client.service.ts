import * as http from "http";
import * as https from "https";
import { HttpException, HttpStatus, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { rethrowServiceError } from "src/core/common/http/service-error";
import {
  CHANGEPAY_DEFAULT_APP_NAME,
  CHANGEPAY_REQUEST_TIMEOUT_MS,
  FOOD_MESSAGES,
  HTTP_DEFAULT_PORT,
  HTTPS_DEFAULT_PORT,
} from "../constants/food.constants";
import { describeChangePayFailure, parseChangePayPayload } from "../helpers/changepay-response.helper";
import { ChangePayHttpMethod, ChangePayRawResponse, ChangePayRequestOptions } from "../types/food.types";

@Injectable()
export class ChangePayClientService {
  private readonly logger = new Logger(ChangePayClientService.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.config.get<boolean>("changepay.enabled"));
  }

  requireConfigured(): void {
    if (!this.isConfigured()) {
      throw new HttpException(FOOD_MESSAGES.CHANGEPAY_NOT_CONFIGURED, HttpStatus.SERVICE_UNAVAILABLE);
    }
  }

  get thirdPartyId(): string {
    return this.config.get<string>("changepay.thirdPartyId") || "";
  }

  get externalToken(): string {
    return this.config.get<string>("changepay.externalToken") || "";
  }

  get clusterId(): string {
    return this.config.get<string>("changepay.clusterId") || "";
  }

  get appName(): string {
    return this.config.get<string>("changepay.appName") || CHANGEPAY_DEFAULT_APP_NAME;
  }

  get defaultCustomerPhone(): string {
    return this.config.get<string>("changepay.defaultCustomerPhone") || "";
  }

  async request<T = unknown>(options: ChangePayRequestOptions): Promise<T> {
    const method = options.method || "GET";
    try {
      this.logger.debug(`Calling ChangePay ${method} ${options.path} query=${JSON.stringify(options.query ?? {})}`);
      this.requireConfigured();
      const baseUrl = this.config.get<string>("changepay.baseUrl") || "";
      const url = new URL(`${baseUrl}${options.path}`);
      if (options.query) {
        for (const [key, value] of Object.entries(options.query)) {
          if (value === undefined || value === null || value === "") {
            continue;
          }
          url.searchParams.set(key, String(value));
        }
      }

      const bodyText = options.body !== undefined ? JSON.stringify(options.body) : undefined;
      const headers: Record<string, string> = {
        Accept: "application/json",
      };
      if (bodyText !== undefined) {
        headers["Content-Type"] = "application/json";
        headers["Content-Length"] = Buffer.byteLength(bodyText).toString();
      }
      if (options.vendorJwt) {
        headers.Authorization = `JWT ${options.vendorJwt}`;
      }
      if (options.appName) {
        headers.AppName = this.appName;
      }

      let response: ChangePayRawResponse;
      try {
        // Use Node http(s) directly so ambient HTTP(S)_PROXY from local tooling
        // does not break ChangePay (global fetch/undici honors proxy env vars).
        response = await this.send(url, method, headers, bodyText);
      } catch (error) {
        const message = error instanceof Error ? error.message : "network error";
        this.logger.error(`ChangePay request failed: ${message}`);
        throw new HttpException(FOOD_MESSAGES.CHANGEPAY_UNREACHABLE, HttpStatus.BAD_GATEWAY);
      }

      const payload = parseChangePayPayload(response.text);

      if (response.status < HttpStatus.OK || response.status >= HttpStatus.AMBIGUOUS) {
        const detail = describeChangePayFailure(payload, response.text, response.statusText);
        this.logger.warn(`ChangePay ${method} ${options.path} → ${response.status}: ${detail}`);
        throw new HttpException(detail || `ChangePay request failed (${response.status})`, HttpStatus.BAD_GATEWAY);
      }

      if (response.status === HttpStatus.NO_CONTENT) {
        return null as T;
      }
      return payload as T;
    } catch (error) {
      rethrowServiceError(error, this.logger, `ChangePayClientService.request ${method} ${options.path}`, "Could not reach campus commerce services");
    }
  }

  private send(
    url: URL,
    method: ChangePayHttpMethod,
    headers: Record<string, string>,
    bodyText?: string,
  ): Promise<ChangePayRawResponse> {
    const transport = url.protocol === "http:" ? http : https;
    return new Promise((resolve, reject) => {
      const req = transport.request(
        {
          protocol: url.protocol,
          hostname: url.hostname,
          port: url.port || (url.protocol === "http:" ? HTTP_DEFAULT_PORT : HTTPS_DEFAULT_PORT),
          path: `${url.pathname}${url.search}`,
          method,
          headers,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on("data", (chunk: Buffer) => chunks.push(chunk));
          res.on("end", () => {
            resolve({
              status: res.statusCode || 0,
              statusText: res.statusMessage || "",
              text: Buffer.concat(chunks).toString("utf8"),
            });
          });
        },
      );
      req.on("error", reject);
      req.setTimeout(CHANGEPAY_REQUEST_TIMEOUT_MS, () => {
        req.destroy(new Error(FOOD_MESSAGES.CHANGEPAY_TIMED_OUT));
      });
      if (bodyText !== undefined) {
        req.write(bodyText);
      }
      req.end();
    });
  }
}
