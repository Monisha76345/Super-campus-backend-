import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { JwtPayload } from "../../common/decorators/current-user.decorator";
import { buildRevokedUserCacheKey } from "../../common/http/session-revocation.helper";
import { RedisService } from "../../redis/redis.service";
import { AUTH_MESSAGES, JWT_FALLBACK_SECRET } from "../constants/auth.constants";
import { RawJwtPayload } from "../types/auth.types";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {
  constructor(
    configService: ConfigService,
    private readonly redis: RedisService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>("jwt.accessSecret") ?? JWT_FALLBACK_SECRET,
    });
  }

  async validate(payload: RawJwtPayload): Promise<JwtPayload> {
    if (!payload.sub || !payload.email) {
      throw new HttpException(AUTH_MESSAGES.INVALID_TOKEN_PAYLOAD, HttpStatus.UNAUTHORIZED);
    }
    const tenantId = payload.tenantId ?? "";
    if (tenantId) {
      const revoked = await this.redis.get<string>(buildRevokedUserCacheKey(tenantId, payload.sub));
      if (revoked) {
        throw new HttpException(AUTH_MESSAGES.ACCOUNT_DISABLED, HttpStatus.UNAUTHORIZED);
      }
    }
    return {
      sub: payload.sub,
      email: payload.email,
      roles: payload.roles ?? [],
      tenantId,
      hostelite: Boolean(payload.hostelite),
    };
  }
}
