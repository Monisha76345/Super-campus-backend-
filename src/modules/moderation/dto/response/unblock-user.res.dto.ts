import { ApiProperty } from "@nestjs/swagger";

export class UnblockUserResDto {
  @ApiProperty()
  unblocked: boolean;
}
