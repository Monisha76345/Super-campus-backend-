import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsNotEmpty, IsOptional, IsString } from "class-validator";

export class TeammateInputDto {
  @ApiProperty({ example: "usr-123" })
  @IsNotEmpty({ message: "teammate userId is required" })
  @IsString({ message: "teammate userId must be text" })
  userId: string;

  @ApiProperty({ example: "Aarav Patel" })
  @IsNotEmpty({ message: "teammate userName is required" })
  @IsString({ message: "teammate userName must be text" })
  userName: string;

  @ApiPropertyOptional({ example: "1NT22CS089" })
  @IsOptional()
  @IsString({ message: "teammate userUsn must be text" })
  userUsn?: string;
}
