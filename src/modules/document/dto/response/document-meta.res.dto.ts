import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class DocumentMetaResDto {
  @ApiProperty({ description: "Storage key of the file" })
  id: string;

  @ApiPropertyOptional({ nullable: true })
  refId: string | null;

  @ApiPropertyOptional({ nullable: true })
  refType: string | null;

  @ApiPropertyOptional({ nullable: true })
  entityId: string | null;

  @ApiPropertyOptional({ nullable: true })
  entityType: string | null;

  @ApiPropertyOptional({ nullable: true })
  userId: string | null;

  @ApiProperty()
  createdAt: string;

  @ApiPropertyOptional({ nullable: true })
  createdBy: string | null;

  @ApiProperty()
  updatedAt: string;

  @ApiPropertyOptional({ nullable: true })
  updatedBy: string | null;
}
