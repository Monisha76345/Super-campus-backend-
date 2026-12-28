import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class UserBlockResDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  blockedUserId: string;

  @ApiProperty()
  blockedUserName: string;

  @ApiPropertyOptional({ nullable: true })
  blockedUserPhotoKey: string | null;

  @ApiPropertyOptional({ nullable: true })
  reason: string | null;

  @ApiProperty()
  createdAt: string;
}
