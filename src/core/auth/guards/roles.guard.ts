import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtPayload } from "../../common/decorators/current-user.decorator";
import { ROLES_KEY } from "../../common/decorators/roles.decorator";
import { HttpUserMessage } from "../../common/http/http-messages";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles?.length) {
      return true;
    }
    const request = context.switchToHttp().getRequest<{ user?: JwtPayload }>();
    const user = request.user;
    if (!user?.roles?.length) {
      throw new HttpException(HttpUserMessage.FORBIDDEN, HttpStatus.FORBIDDEN);
    }
    const allowed = requiredRoles.some((role) => user.roles.includes(role));
    if (!allowed) {
      throw new HttpException(HttpUserMessage.FORBIDDEN, HttpStatus.FORBIDDEN);
    }
    return true;
  }
}
