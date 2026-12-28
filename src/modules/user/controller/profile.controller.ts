import { Body, Controller, Delete, Get, HttpStatus, Param, Patch, Post, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { BufferedFile } from "src/common/s3-client/file.model";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { UPLOAD_MAX_BYTES } from "../constants/user.constants";
import { EducationItemReqDto } from "../dto/request/education-item.req.dto";
import { ExperienceItemReqDto } from "../dto/request/experience-item.req.dto";
import { SkillItemReqDto } from "../dto/request/skill-item.req.dto";
import { UpdateProfileReqDto } from "../dto/request/update-profile.req.dto";
import { ProfileResDto } from "../dto/response/profile.res.dto";
import { ProfileService } from "../service/profile.service";

@ApiTags("Profile")
@ApiBearerAuth()
@Controller("profile")
export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Get()
  @ApiOperation({ summary: "Read the signed-in campus profile" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No campus account or directory row exists for this login" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The profile could not be loaded" })
  async getMine(@CurrentUser() user: JwtPayload): Promise<ApiResponseDto<ProfileResDto>> {
    return ApiResponseDto.success(await this.profiles.getMine(user.sub), "Success");
  }

  @Patch()
  @ApiOperation({ summary: "Update the signed-in campus profile" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The body is invalid or the handle format is not allowed" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No campus account or directory row exists for this login" })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: "The handle is already used on this campus" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The profile could not be updated" })
  async updateMine(
    @CurrentUser() user: JwtPayload,
    @Body() body: UpdateProfileReqDto,
  ): Promise<ApiResponseDto<ProfileResDto>> {
    return ApiResponseDto.success(await this.profiles.updateMine(user.sub, body), "Success");
  }

  @Post("photo")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: UPLOAD_MAX_BYTES } }))
  @ApiConsumes("multipart/form-data")
  @ApiBody({ schema: { type: "object", required: ["file"], properties: { file: { type: "string", format: "binary" } } } })
  @ApiOperation({ summary: "Upload the profile photo" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "No photo was sent or the file is not an image" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No campus account or directory row exists for this login" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The photo could not be uploaded" })
  async uploadPhoto(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: BufferedFile,
  ): Promise<ApiResponseDto<ProfileResDto>> {
    return ApiResponseDto.success(await this.profiles.uploadPhoto(user.sub, file), "Success");
  }

  @Post("education")
  @ApiOperation({ summary: "Add an education entry" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The education entry is invalid" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No campus account or directory row exists for this login" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The education entry could not be added" })
  async addEducation(
    @CurrentUser() user: JwtPayload,
    @Body() body: EducationItemReqDto,
  ): Promise<ApiResponseDto<ProfileResDto>> {
    return ApiResponseDto.success(await this.profiles.addEducation(user.sub, body), "Success");
  }

  @Patch("education/:itemId")
  @ApiOperation({ summary: "Update an education entry" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The education entry is invalid" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The account or the education entry was not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The education entry could not be updated" })
  async updateEducation(
    @CurrentUser() user: JwtPayload,
    @Param("itemId") itemId: string,
    @Body() body: EducationItemReqDto,
  ): Promise<ApiResponseDto<ProfileResDto>> {
    return ApiResponseDto.success(await this.profiles.updateEducation(user.sub, itemId, body), "Success");
  }

  @Delete("education/:itemId")
  @ApiOperation({ summary: "Remove an education entry" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The account or the education entry was not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The education entry could not be removed" })
  async removeEducation(
    @CurrentUser() user: JwtPayload,
    @Param("itemId") itemId: string,
  ): Promise<ApiResponseDto<ProfileResDto>> {
    return ApiResponseDto.success(await this.profiles.removeEducation(user.sub, itemId), "Success");
  }

  @Post("experience")
  @ApiOperation({ summary: "Add an experience entry" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The experience entry is invalid" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No campus account or directory row exists for this login" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The experience entry could not be added" })
  async addExperience(
    @CurrentUser() user: JwtPayload,
    @Body() body: ExperienceItemReqDto,
  ): Promise<ApiResponseDto<ProfileResDto>> {
    return ApiResponseDto.success(await this.profiles.addExperience(user.sub, body), "Success");
  }

  @Patch("experience/:itemId")
  @ApiOperation({ summary: "Update an experience entry" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The experience entry is invalid" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The account or the experience entry was not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The experience entry could not be updated" })
  async updateExperience(
    @CurrentUser() user: JwtPayload,
    @Param("itemId") itemId: string,
    @Body() body: ExperienceItemReqDto,
  ): Promise<ApiResponseDto<ProfileResDto>> {
    return ApiResponseDto.success(await this.profiles.updateExperience(user.sub, itemId, body), "Success");
  }

  @Delete("experience/:itemId")
  @ApiOperation({ summary: "Remove an experience entry" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The account or the experience entry was not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The experience entry could not be removed" })
  async removeExperience(
    @CurrentUser() user: JwtPayload,
    @Param("itemId") itemId: string,
  ): Promise<ApiResponseDto<ProfileResDto>> {
    return ApiResponseDto.success(await this.profiles.removeExperience(user.sub, itemId), "Success");
  }

  @Post("skills")
  @ApiOperation({ summary: "Add a skill" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "The skill name is missing or too long" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "No campus account or directory row exists for this login" })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: "The skill is already on the profile" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The skill could not be added" })
  async addSkill(@CurrentUser() user: JwtPayload, @Body() body: SkillItemReqDto): Promise<ApiResponseDto<ProfileResDto>> {
    return ApiResponseDto.success(await this.profiles.addSkill(user.sub, body), "Success");
  }

  @Delete("skills/:itemId")
  @ApiOperation({ summary: "Remove a skill" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The account or the skill was not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "The skill could not be removed" })
  async removeSkill(
    @CurrentUser() user: JwtPayload,
    @Param("itemId") itemId: string,
  ): Promise<ApiResponseDto<ProfileResDto>> {
    return ApiResponseDto.success(await this.profiles.removeSkill(user.sub, itemId), "Success");
  }
}
