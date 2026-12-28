import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsOptional } from "class-validator";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { OpportunityType } from "../../entity/enums/opportunity-type.enum";

export class OpportunityListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: OpportunityType, description: "INTERNSHIP or JOB" })
  @IsOptional()
  @IsEnum(OpportunityType, { message: "type must be INTERNSHIP or JOB" })
  type?: OpportunityType;
}
