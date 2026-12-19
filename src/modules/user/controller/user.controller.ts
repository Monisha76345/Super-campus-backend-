import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiProduces, ApiTags } from "@nestjs/swagger";
import { BufferedFile } from "src/common/s3-client/file.model";
import { ROLES } from "src/core/common/constants/roles";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { Roles } from "src/core/common/decorators/roles.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { DeleteAccountReqDto } from "../dto/request/delete-account.req.dto";
import { PageQueryDto } from "../dto/request/page-query.dto";
import { SetHosteliteReqDto } from "../dto/request/set-hostelite.req.dto";
import { SetParentPhoneReqDto } from "../dto/request/set-parent-phone.req.dto";
import { DeleteAccountResDto } from "../dto/response/delete-account.res.dto";
import { DirectoryResDto } from "../dto/response/directory.res.dto";
import { ImportBatchResDto } from "../dto/response/import-batch.res.dto";
import { PendingAlumniPageResDto } from "../dto/response/pending-alumni.res.dto";
import { UpdateThemeReqDto } from "../dto/request/update-theme.req.dto";
import {
  buildDirectoryExcelTemplate,
  DIRECTORY_EXCEL_TEMPLATE_FILENAME,
  directoryExcelMimeType,
} from "../service/directory-excel";
import { UserService } from "../service/user.service";

@ApiTags("Users")
@ApiBearerAuth()
@Controller(["users", "user"])
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get("import/template")
  @Roles(ROLES.CAMPUS_ADMIN, ROLES.SUPER_ADMIN)
  @ApiProduces("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
  @ApiOperation({
    summary: "Download the college directory Excel template",
    description:
      "CDRMS-style workbook: green title, yellow column headers, empty rows to fill. Upload the filled .xlsx (or a .csv with the same headers) via POST /users/import.",
  })
  async downloadImportTemplate(): Promise<StreamableFile> {
    const buffer = await buildDirectoryExcelTemplate();
    const encoded = encodeURIComponent(DIRECTORY_EXCEL_TEMPLATE_FILENAME);
    return new StreamableFile(buffer, {
      type: directoryExcelMimeType(),
      disposition: `attachment; filename="${DIRECTORY_EXCEL_TEMPLATE_FILENAME}"; filename*=UTF-8''${encoded}`,
    });
  }

  @Post("import")
  @Roles(ROLES.CAMPUS_ADMIN, ROLES.SUPER_ADMIN)
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 5 * 1024 * 1024 } }))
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
  async importDirectory(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: BufferedFile,
  ): Promise<ApiResponseDto<ImportBatchResDto>> {
    if (!file?.buffer?.length) {
      throw new BadRequestException("A directory file is required");
    }
    const name = file.originalname?.toLowerCase() ?? "";
    const ok =
      name.endsWith(".xlsx") ||
      name.endsWith(".xls") ||
      name.endsWith(".csv") ||
      name.endsWith(".txt") ||
      !name;
    if (!ok) {
      throw new BadRequestException("Upload the Excel template (.xlsx) or a CSV file");
    }
    const result = await this.userService.importDirectory(user.sub, file.originalname, file.buffer);
    return ApiResponseDto.success(result, "Success");
  }

  @Get("directory/:usn")
  @Roles(ROLES.WARDEN, ROLES.SUPER_ADMIN, ROLES.CAMPUS_ADMIN)
  @ApiOperation({ summary: "Look up a campus directory record by USN (Warden / Super Admin)" })
  async getDirectoryByUsn(@Param("usn") usn: string): Promise<ApiResponseDto<DirectoryResDto>> {
    const result = await this.userService.getDirectoryByUsn(usn);
    return ApiResponseDto.success(result, "Success");
  }

  @Patch("directory/:usn/hostelite")
  @Roles(ROLES.WARDEN, ROLES.SUPER_ADMIN, ROLES.CAMPUS_ADMIN)
  @ApiOperation({ summary: "Mark a student as a hostelite or a day scholar (Warden / Super Admin)" })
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
  async pendingAlumni(@Query() query: PageQueryDto): Promise<ApiResponseDto<PendingAlumniPageResDto>> {
    const result = await this.userService.listPendingAlumni(query.page ?? 1, query.limit ?? 20);
    return ApiResponseDto.success(result, "Success");
  }

  @Post("directory/:usn/alumni/approve")
  @Roles(ROLES.CAMPUS_ADMIN, ROLES.SUPER_ADMIN)
  @ApiOperation({ summary: "Approve an alumni USN and mobile number" })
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
  async rejectAlumni(
    @CurrentUser() user: JwtPayload,
    @Param("usn") usn: string,
  ): Promise<ApiResponseDto<DirectoryResDto>> {
    const result = await this.userService.rejectAlumni(user.sub, usn);
    return ApiResponseDto.success(result, "Success");
  }

  @Patch("theme")
  @ApiOperation({ summary: "Update signed-in user's theme preference in the user table" })
  async updateTheme(
    @CurrentUser() user: JwtPayload,
    @Body() body: UpdateThemeReqDto,
  ): Promise<ApiResponseDto<{ theme: string }>> {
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
