import { ApiProperty } from "@nestjs/swagger";

export class DeleteAccountResDto {
  @ApiProperty({ example: true })
  scheduled: boolean;

  @ApiProperty({
    description: "ISO timestamp when hard delete is expected (deletedAt + 30 days)",
    example: "2026-04-02T12:00:00.000Z",
  })
  hardDeleteAfter: string;

  @ApiProperty({ example: 30 })
  gracePeriodDays: number;
}
