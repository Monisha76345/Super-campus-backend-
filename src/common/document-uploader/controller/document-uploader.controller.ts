import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiResponse, ApiSecurity, ApiTags } from "@nestjs/swagger";
import { Response } from "express";
import { Readable } from "stream";
import { BufferedFile } from "src/common/s3-client/file.model";
import { JwtAuthGuard } from "src/core/auth/guards/jwt-auth.guard";
import { API_ERROR_DESCRIPTIONS } from "src/core/common/constants/api-docs.constants";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { DocumentListQueryDto } from "src/modules/document/dto/request/document-list-query.req.dto";
import { UploadDocumentReqDto } from "src/modules/document/dto/request/upload-document.req.dto";
import { DocumentUploaderService } from "../services/document-uploader.service";
import { Public } from "src/core/common/decorators/public.decorator";
import { DocumentMetaResDto } from "src/modules/document/dto/response/document-meta.res.dto";

@ApiTags("Document Uploader")
@ApiBearerAuth()
@ApiSecurity("tenant-id")
@Controller("document-uploader")
@UseGuards(JwtAuthGuard)
export class DocumentUploaderController {
  constructor(private readonly documentUploaderService: DocumentUploaderService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor("file"))
  @ApiConsumes("multipart/form-data")
  @ApiBody({ type: UploadDocumentReqDto })
  @ApiOperation({ summary: "Upload a document to MinIO and store its record" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The file is missing, or entityType and entityId were not sent" })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async upload(
    @UploadedFile() file: BufferedFile,
    @Body("entityType") entityType: string,
    @Body("entityId") entityId: string,
    @Body("refType") refType: string,
    @Body("refId") refId: string,
    @Query("entityType") qEntityType: string,
    @Query("entityId") qEntityId: string,
    @Query("refType") qRefType: string,
    @Query("refId") qRefId: string,
  ) {
    const result = await this.documentUploaderService.uploadFromRequest(
      file,
      { entityType, entityId, refType, refId },
      { entityType: qEntityType, entityId: qEntityId, refType: qRefType, refId: qRefId },
    );
    return ApiResponseDto.success(result, "Document uploaded successfully");
  }

  @Get("get-all-files")
  @ApiOperation({ summary: "List files for an entity, one page at a time (newest first)" })
  @ApiResponse({ status: HttpStatus.OK, description: "Files retrieved; pagination is in metadata.pagination", type: [DocumentMetaResDto] })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "entityType and entityId were not sent, or page / limit is not a valid number",
  })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async getAll(@Query() query: DocumentListQueryDto): Promise<ApiResponseDto<DocumentMetaResDto[]>> {
    const result = await this.documentUploaderService.getDocuments(query);
    return ApiResponseDto.success(result, "Success");
  }

  @Public()
  @Get("preview")
  @ApiOperation({
    summary: "Preview a document by storage key",
    description: "Send download=1 to receive the file as an attachment so browsers save it instead of displaying it.",
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The key query parameter was not sent" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No stored file exists for this key, or it is empty" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async preview(
    @Query("key") key: string,
    @Query("type") type: string,
    @Query("ext") ext: string,
    @Query("download") download: string,
    @Headers("range") range: string | undefined,
    @Res() res: Response,
  ) {
    const preview = await this.documentUploaderService.getPreview(key, type, ext, download, range);
    res.status(preview.statusCode).set(preview.headers);
    if (preview.body instanceof Readable) {
      preview.body.pipe(res);
      return;
    }
    res.send(preview.body);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Soft-delete a document and remove the stored file" })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No document exists with this id" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async delete(@Param("id") id: string) {
    const result = await this.documentUploaderService.deleteDocument(id);
    return ApiResponseDto.success(result, "Deleted successfully");
  }
}
