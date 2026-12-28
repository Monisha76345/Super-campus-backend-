import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { JwtPayload } from "../../common/decorators/current-user.decorator";
import { AUTH_MESSAGES, JWT_FALLBACK_SECRET } from "../constants/auth.constants";
import { RawJwtPayload } from "../types/auth.types";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>("jwt.accessSecret") ?? JWT_FALLBACK_SECRET,
    });
  }

  validate(payload: RawJwtPayload): JwtPayload {
    if (!payload.sub || !payload.email) {
      throw new HttpException(AUTH_MESSAGES.INVALID_TOKEN_PAYLOAD, HttpStatus.UNAUTHORIZED);
    }
    return {
      sub: payload.sub,
      email: payload.email,
      roles: payload.roles ?? [],
      tenantId: payload.tenantId ?? "",
      hostelite: Boolean(payload.hostelite),
    };
  }
}
