import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsNotEmpty, IsOptional, IsString } from "class-validator";

export class AddTeammateDto {
  @ApiProperty({ example: "usr-1234" })
  @IsNotEmpty({ message: "userId is required" })
  @IsString({ message: "userId must be text" })
  userId: string;

  @ApiProperty({ example: "Aarav Patel" })
  @IsNotEmpty({ message: "userName is required" })
  @IsString({ message: "userName must be text" })
  userName: string;

  @ApiPropertyOptional({ example: "1NT22CS089" })
  @IsOptional()
  @IsString({ message: "userUsn must be text" })
  userUsn?: string;
}
