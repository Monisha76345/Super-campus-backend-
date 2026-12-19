import { ApiProperty } from "@nestjs/swagger";

export class FoodStatusResDto {
  @ApiProperty({ description: "Whether ChangePay commerce is configured on this server" })
  enabled: boolean;

  @ApiProperty({ type: String, nullable: true, description: "ChangePay cluster id, or null when not configured" })
  clusterId: string | null;
}
