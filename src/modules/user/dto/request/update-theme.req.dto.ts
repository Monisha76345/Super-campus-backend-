import { ApiProperty } from "@nestjs/swagger";
import { IsIn, IsNotEmpty, IsString } from "class-validator";
import { THEME_OPTIONS } from "../../constants/user.constants";

export class UpdateThemeReqDto {
  @ApiProperty({
    description: "User preferred UI theme",
    example: "dark",
    enum: THEME_OPTIONS,
  })
  @IsString({ message: "theme must be text" })
  @IsNotEmpty({ message: "theme is required" })
  @IsIn([...THEME_OPTIONS], { message: `theme must be one of: ${THEME_OPTIONS.join(", ")}` })
  theme: string;
}
