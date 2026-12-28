import { ApiProperty } from "@nestjs/swagger";

export class ConnectionActionResDto {
  @ApiProperty()
  status: string;

  @ApiProperty()
  message: string;
}
