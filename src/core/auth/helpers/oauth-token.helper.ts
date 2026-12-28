import { HttpException, HttpStatus, Logger } from "@nestjs/common";
import { OAuth2Client } from "google-auth-library";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { APPLE_ISSUER, APPLE_JWKS_URL, AUTH_MESSAGES } from "../constants/auth.constants";
import type { OAuthProviderConfig, VerifiedAppleIdentity, VerifiedGoogleIdentity } from "../types/auth.types";

const googleClient = new OAuth2Client();
let cachedAppleJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getAppleJwks(): ReturnType<typeof createRemoteJWKSet> {
  if (!cachedAppleJwks) {
    cachedAppleJwks = createRemoteJWKSet(new URL(APPLE_JWKS_URL));
  }
  return cachedAppleJwks;
}

function isAllowedGoogleDomain(email: string, hostedDomain: string | undefined, allowedDomains: readonly string[]): boolean {
  const emailDomain = email.split("@")[1]?.trim().toLowerCase() ?? "";
  if (!emailDomain || !allowedDomains.includes(emailDomain)) {
    return false;
  }
  if (hostedDomain) {
    return allowedDomains.includes(hostedDomain.trim().toLowerCase());
  }
  return true;
}

export async function verifyGoogleIdToken(
  idToken: string,
  oauthConfig: OAuthProviderConfig["google"] | undefined,
  logger: Logger,
): Promise<VerifiedGoogleIdentity> {
  if (!oauthConfig?.clientIds?.length) {
    throw new HttpException(AUTH_MESSAGES.GOOGLE_NOT_CONFIGURED, HttpStatus.SERVICE_UNAVAILABLE);
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: oauthConfig.clientIds,
    });
    payload = ticket.getPayload();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    logger.warn(`Google ID token verification failed: ${reason}`);
    throw new HttpException(AUTH_MESSAGES.GOOGLE_TOKEN_INVALID, HttpStatus.UNAUTHORIZED);
  }

  if (!payload?.sub || !payload.email || payload.email_verified !== true) {
    throw new HttpException(AUTH_MESSAGES.GOOGLE_TOKEN_INVALID, HttpStatus.UNAUTHORIZED);
  }

  const email = payload.email.trim().toLowerCase();
  if (!isAllowedGoogleDomain(email, payload.hd, oauthConfig.allowedDomains)) {
    throw new HttpException(AUTH_MESSAGES.GOOGLE_DOMAIN_RESTRICTED, HttpStatus.FORBIDDEN);
  }

  return {
    sub: payload.sub,
    email,
    fullName: payload.name?.trim() || null,
  };
}

export async function verifyAppleIdentityToken(
  identityToken: string,
  oauthConfig: OAuthProviderConfig["apple"] | undefined,
  logger: Logger,
): Promise<VerifiedAppleIdentity> {
  if (!oauthConfig?.clientIds?.length) {
    throw new HttpException(AUTH_MESSAGES.APPLE_NOT_CONFIGURED, HttpStatus.SERVICE_UNAVAILABLE);
  }

  let payload: Record<string, unknown>;
  try {
    const result = await jwtVerify(identityToken, getAppleJwks(), {
      issuer: APPLE_ISSUER,
      audience: oauthConfig.clientIds,
    });
    payload = result.payload as Record<string, unknown>;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    logger.warn(`Apple identity token verification failed: ${reason}`);
    throw new HttpException(AUTH_MESSAGES.APPLE_TOKEN_INVALID, HttpStatus.UNAUTHORIZED);
  }

  const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
  if (!sub) {
    throw new HttpException(AUTH_MESSAGES.APPLE_TOKEN_INVALID, HttpStatus.UNAUTHORIZED);
  }

  const rawEmail = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : null;
  const emailVerified = payload.email_verified === true || payload.email_verified === "true";

  return {
    sub,
    email: rawEmail || null,
    emailVerified,
  };
}
