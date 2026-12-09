import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class OutpassPrefillResDto {
  @ApiProperty({ description: "Whether the student is registered as a hostelite" })
  isHostelite: boolean;

  @ApiPropertyOptional({
    nullable: true,
    description: "Official parent phone from campus directory (source of truth for SMS)",
    example: "9876543210",
  })
  parentPhone: string | null;

  @ApiPropertyOptional({ nullable: true, example: "1NT21CS001" })
  usn: string | null;

  @ApiProperty()
  fullName: string;
}
