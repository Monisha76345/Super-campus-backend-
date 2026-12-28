import { ApiProperty } from "@nestjs/swagger";
import { THEME_OPTIONS } from "../../constants/user.constants";

export class ThemeResDto {
  @ApiProperty({ example: "dark", enum: THEME_OPTIONS })
  theme: string;
}
