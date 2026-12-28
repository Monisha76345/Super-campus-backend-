import { ApiProperty } from "@nestjs/swagger";
import { IsEnum, IsNotEmpty } from "class-validator";
import { ProjectStatus } from "../../entity/enums/project-status.enum";

export class UpdateProjectStatusReqDto {
  @ApiProperty({ enum: ProjectStatus, example: ProjectStatus.ACTIVE })
  @IsNotEmpty({ message: "status is required" })
  @IsEnum(ProjectStatus, { message: "status must be OPEN, ACTIVE, COMPLETED, or ARCHIVED" })
  status: ProjectStatus;
}
