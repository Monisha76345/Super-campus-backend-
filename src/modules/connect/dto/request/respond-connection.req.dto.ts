import { ApiProperty } from "@nestjs/swagger";
import { IsEnum } from "class-validator";
import { ConnectionAction } from "../../entity/enums/connection-action.enum";

export class RespondConnectionReqDto {
  @ApiProperty({ enum: ConnectionAction, description: "ACCEPT or DECLINE" })
  @IsEnum(ConnectionAction, { message: "action must be ACCEPT or DECLINE" })
  action: ConnectionAction;
}
