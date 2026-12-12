import { ApiProperty } from "@nestjs/swagger";
import { IsIn, IsNotEmpty, IsString } from "class-validator";

export class UpdateThemeReqDto {
  @ApiProperty({
    description: "User preferred UI theme",
    example: "dark",
    enum: ["dark", "light", "system"],
  })
  @IsString({ message: "theme must be text" })
  @IsNotEmpty({ message: "theme is required" })
  @IsIn(["dark", "light", "system"], { message: "theme must be dark, light, or system" })
  theme: string;
}