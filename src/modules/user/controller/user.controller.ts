import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiProduces, ApiResponse, ApiTags } from "@nestjs/swagger";
import { BufferedFile } from "src/common/s3-client/file.model";
import { ROLES } from "src/core/common/constants/roles";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { Roles } from "src/core/common/decorators/roles.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { XLSX_MIME } from "../constants/directory-import.constants";
import { UPLOAD_MAX_BYTES } from "../constants/user.constants";
import { DeleteAccountReqDto } from "../dto/request/delete-account.req.dto";
import { SetHosteliteReqDto } from "../dto/request/set-hostelite.req.dto";
import { SetParentPhoneReqDto } from "../dto/request/set-parent-phone.req.dto";
import { DeleteAccountResDto } from "../dto/response/delete-account.res.dto";
import { DirectoryResDto } from "../dto/response/directory.res.dto";
import { ImportBatchResDto } from "../dto/response/import-batch.res.dto";
import { ThemeResDto } from "../dto/response/theme.res.dto";
import { UpdateThemeReqDto } from "../dto/request/update-theme.req.dto";
import { UserService } from "../service/user.service";

@ApiTags("Users")
@ApiBearerAuth()
@Controller(["users", "user"])
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get("import/template")
  @Roles(ROLES.CAMPUS_ADMIN, ROLES.SUPER_ADMIN)
  @ApiProduces(XLSX_MIME)
  @ApiOperation({
    summary: "Download the college directory Excel template",
    description:
      "CDRMS-style workbook: green title, yellow column headers, empty rows to fill. Upload the filled .xlsx (or a .csv with the same headers) via POST /users/import.",
  })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The template could not be built" })
  async downloadImportTemplate(): Promise<StreamableFile> {
    const template = await this.userService.buildImportTemplate();
    const encoded = encodeURIComponent(template.fileName);
    return new StreamableFile(template.buffer, {
      type: template.mimeType,
      disposition: `attachment; filename="${template.fileName}"; filename*=UTF-8''${encoded}`,
    });
  }

  @Post("import")
  @Roles(ROLES.CAMPUS_ADMIN, ROLES.SUPER_ADMIN)
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: UPLOAD_MAX_BYTES } }))
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["file"],
      properties: { file: { type: "string", format: "binary" } },
    },
  })
  @ApiOperation({
    summary: "Import the college directory",
    description:
      "Accepts the Excel template (.xlsx) or CSV with columns: USN, full name, college email, password, department, batch, program, hostelite (yes/no), role, mobile, parentPhone. Download GET /users/import/template first.",
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "The file is missing, is not .xlsx/.csv, cannot be read, has no headers or rows, or the campus email domain is not configured",
  })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The directory could not be imported" })
  async importDirectory(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: BufferedFile,
  ): Promise<ApiResponseDto<ImportBatchResDto>> {
    const result = await this.userService.importDirectory(user.sub, file?.originalname, file?.buffer);
    return ApiResponseDto.success(result, "Success");
  }

  @Get("directory/:usn")
  @Roles(ROLES.WARDEN, ROLES.SUPER_ADMIN, ROLES.CAMPUS_ADMIN)
  @ApiOperation({ summary: "Look up a campus directory record by USN (Warden / Super Admin)" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The USN is not on the campus list" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The directory record could not be loaded" })
  async getDirectoryByUsn(@Param("usn") usn: string): Promise<ApiResponseDto<DirectoryResDto>> {
    const result = await this.userService.getDirectoryByUsn(usn);
    return ApiResponseDto.success(result, "Success");
  }

  @Patch("directory/:usn/hostelite")
  @Roles(ROLES.WARDEN, ROLES.SUPER_ADMIN, ROLES.CAMPUS_ADMIN)
  @ApiOperation({ summary: "Mark a student as a hostelite or a day scholar (Warden / Super Admin)" })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "The body is invalid, the record is not a student, or the account is disabled",
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The USN is not on the campus list" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The hostelite status could not be updated" })
  async setHostelite(
    @CurrentUser() user: JwtPayload,
    @Param("usn") usn: string,
    @Body() body: SetHosteliteReqDto,
  ): Promise<ApiResponseDto<DirectoryResDto>> {
    const result = await this.userService.setHostelite(user.sub, usn, body.isHostelite);
    return ApiResponseDto.success(result, "Success");
  }

  @Patch("directory/:usn/parent-phone")
  @Roles(ROLES.WARDEN, ROLES.SUPER_ADMIN, ROLES.CAMPUS_ADMIN)
  @ApiOperation({
    summary: "Update a student's official parent phone for outpass SMS (Warden / Super Admin)",
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "The phone is invalid, the record is not a student, or the account is disabled",
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The USN is not on the campus list" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The parent phone could not be updated" })
  async setParentPhone(
    @CurrentUser() user: JwtPayload,
    @Param("usn") usn: string,
    @Body() body: SetParentPhoneReqDto,
  ): Promise<ApiResponseDto<DirectoryResDto>> {
    const result = await this.userService.setParentPhone(user.sub, usn, body.parentPhone);
    return ApiResponseDto.success(result, "Parent phone updated successfully");
  }

  @Post("directory/:usn/alumni")
  @Roles(ROLES.CAMPUS_ADMIN, ROLES.SUPER_ADMIN)
  @ApiOperation({
    summary: "Convert a student to alumni",
    description: "College email login stops. The person submits a USN and mobile number, then an admin approves it.",
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Only a student record can be converted to alumni" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The USN is not on the campus list" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The student could not be converted to alumni" })
  async convertToAlumni(
    @CurrentUser() user: JwtPayload,
    @Param("usn") usn: string,
  ): Promise<ApiResponseDto<DirectoryResDto>> {
    const result = await this.userService.convertToAlumni(user.sub, usn);
    return ApiResponseDto.success(result, "Success");
  }

  @Get("alumni/pending")
  @Roles(ROLES.CAMPUS_ADMIN, ROLES.SUPER_ADMIN)
  @ApiOperation({ summary: "List alumni waiting for approval" })
  @ApiResponse({ status: HttpStatus.OK, description: "Pending alumni retrieved; pagination is in metadata.pagination", type: [DirectoryResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "page or limit is not a valid number" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Pending alumni could not be loaded" })
  async pendingAlumni(
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<DirectoryResDto[]>> {
    const result = await this.userService.listPendingAlumni(user.sub, query);
    return ApiResponseDto.success(result, "Success");
  }

  @Post("directory/:usn/alumni/approve")
  @Roles(ROLES.CAMPUS_ADMIN, ROLES.SUPER_ADMIN)
  @ApiOperation({ summary: "Approve an alumni USN and mobile number" })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "The USN is not an alumni record or has no mobile number yet",
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The USN is not on the campus list" })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: "The login is already registered to another campus" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The alumni could not be approved" })
  async approveAlumni(
    @CurrentUser() user: JwtPayload,
    @Param("usn") usn: string,
  ): Promise<ApiResponseDto<DirectoryResDto>> {
    const result = await this.userService.approveAlumni(user.sub, usn);
    return ApiResponseDto.success(result, "Success");
  }

  @Post("directory/:usn/alumni/reject")
  @Roles(ROLES.CAMPUS_ADMIN, ROLES.SUPER_ADMIN)
  @ApiOperation({ summary: "Reject an alumni mobile claim" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The USN is not an alumni record" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The USN is not on the campus list" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The alumni claim could not be rejected" })
  async rejectAlumni(
    @CurrentUser() user: JwtPayload,
    @Param("usn") usn: string,
  ): Promise<ApiResponseDto<DirectoryResDto>> {
    const result = await this.userService.rejectAlumni(user.sub, usn);
    return ApiResponseDto.success(result, "Success");
  }

  @Patch("theme")
  @ApiOperation({ summary: "Update signed-in user's theme preference in the user table" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "theme is not dark, light, or system" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The theme could not be updated" })
  async updateTheme(
    @CurrentUser() user: JwtPayload,
    @Body() body: UpdateThemeReqDto,
  ): Promise<ApiResponseDto<ThemeResDto>> {
    const result = await this.userService.updateTheme(user.sub, body.theme);
    return ApiResponseDto.success(result, "Theme updated successfully");
  }

  @Delete("me")
  @ApiOperation({
    summary: "Request controlled account deletion",
    description:
      "Deletes the user's login/account and personal profile (scheduled hard-delete after 30 days). " +
      "Does NOT erase institutional records the campus may need — e.g. hostel outpass, payments, " +
      "disciplinary or administrative history. College directory rows are retained but login is disabled.",
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Deletion is not confirmed, the reason is invalid, or the written reason is missing",
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The account was not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The account could not be deleted" })
  async deleteMyAccount(
    @CurrentUser() user: JwtPayload,
    @Body() body: DeleteAccountReqDto,
  ): Promise<ApiResponseDto<DeleteAccountResDto>> {
    const result = await this.userService.requestAccountDeletion(user.sub, body);
    return ApiResponseDto.success(
      result,
      "Account deletion scheduled. Login is disabled now; personal profile data is removed after 30 days. Campus records such as outpass are retained.",
    );
  }
}
