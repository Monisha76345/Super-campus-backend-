import { PartialType } from "@nestjs/swagger";
import { CreateProjectReqDto } from "./create-project.req.dto";

/**
 * Every field is optional; omitted fields keep their current value.
 * `skills`, `supportNeeds`, and `pdfDocument` replace the existing set when sent; `pdfDocument: null` removes the document.
 */
export class UpdateProjectReqDto extends PartialType(CreateProjectReqDto) {}
