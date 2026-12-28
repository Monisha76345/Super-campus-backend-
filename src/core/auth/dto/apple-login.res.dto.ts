import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { LoginResDto } from "./login.res.dto";

export class AppleLoginResDto {
  @ApiProperty({ description: "True when the Apple account is already linked and a session was opened." })
  linked: boolean;

  @ApiPropertyOptional({ type: LoginResDto, nullable: true })
  session: LoginResDto | null;

  @ApiPropertyOptional({
    nullable: true,
    description: "Short-lived linking token present when the user must verify their college email once.",
  })
  linkToken: string | null;
}
