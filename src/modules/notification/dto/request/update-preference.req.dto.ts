import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsOptional } from "class-validator";

export class UpdateNotificationPreferenceReqDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: "messagesEnabled must be true or false" })
  messagesEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: "projectsEnabled must be true or false" })
  projectsEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: "outpassEnabled must be true or false" })
  outpassEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: "sportsEnabled must be true or false" })
  sportsEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: "marketplaceEnabled must be true or false" })
  marketplaceEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: "connectEnabled must be true or false" })
  connectEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean({ message: "campusEnabled must be true or false" })
  campusEnabled?: boolean;
}
