import { Body, Controller, Delete, Get, HttpStatus, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { RegisterDeviceTokenReqDto } from "../dto/request/register-device-token.req.dto";
import { UpdateNotificationPreferenceReqDto } from "../dto/request/update-preference.req.dto";
import {
  DeviceTokenAckResDto,
  MarkAllReadResDto,
  NotificationPreferenceResDto,
  NotificationResDto,
  UnreadCountResDto,
} from "../dto/response/notification.res.dto";
import { NotificationService } from "../service/notification.service";
import { INBOX_DEFAULT_LIMIT, INBOX_DEFAULT_OFFSET, INBOX_MAX_LIMIT } from "../constants/notification.constants";

@ApiTags("Notifications")
@ApiBearerAuth()
@Controller("notifications")
export class NotificationController {
  constructor(private readonly notifications: NotificationService) {}

  @Get()
  @ApiOperation({ summary: "List in-app notification inbox (newest first)" })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "offset", required: false, type: Number })
  @ApiResponse({ status: HttpStatus.OK, description: "Notifications retrieved", type: [NotificationResDto] })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Notifications could not be loaded" })
  async list(
    @CurrentUser() user: JwtPayload,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ): Promise<ApiResponseDto<NotificationResDto[]>> {
    const data = await this.notifications.listInbox(
      user.sub,
      Math.min(Number(limit) || INBOX_DEFAULT_LIMIT, INBOX_MAX_LIMIT),
      Number(offset) || INBOX_DEFAULT_OFFSET,
    );
    return ApiResponseDto.success(data, "Success");
  }

  @Get("unread-count")
  @ApiOperation({ summary: "Unread notification count for badge" })
  @ApiResponse({ status: HttpStatus.OK, description: "Unread count retrieved", type: UnreadCountResDto })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Unread count could not be loaded" })
  async unreadCount(@CurrentUser() user: JwtPayload): Promise<ApiResponseDto<UnreadCountResDto>> {
    const data = await this.notifications.unreadCount(user.sub);
    return ApiResponseDto.success(data, "Success");
  }

  @Patch(":id/read")
  @ApiOperation({ summary: "Mark a single notification as read" })
  @ApiResponse({ status: HttpStatus.OK, description: "Notification marked as read", type: NotificationResDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Notification not found for the current user" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Notification could not be marked as read" })
  async markRead(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ): Promise<ApiResponseDto<NotificationResDto>> {
    const data = await this.notifications.markRead(user.sub, id);
    return ApiResponseDto.success(data, "Marked as read");
  }

  @Post("read-all")
  @ApiOperation({ summary: "Mark all notifications as read" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "All notifications marked as read", type: MarkAllReadResDto })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Notifications could not be marked as read" })
  async markAllRead(
    @CurrentUser() user: JwtPayload,
  ): Promise<ApiResponseDto<MarkAllReadResDto>> {
    const data = await this.notifications.markAllRead(user.sub);
    return ApiResponseDto.success(data, "All marked as read");
  }

  @Post("device-token")
  @ApiOperation({ summary: "Register Expo push token for this device" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Device token registered", type: DeviceTokenAckResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Token or platform is invalid" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Device could not be registered" })
  async registerToken(
    @CurrentUser() user: JwtPayload,
    @Body() body: RegisterDeviceTokenReqDto,
  ): Promise<ApiResponseDto<DeviceTokenAckResDto>> {
    const data = await this.notifications.registerDeviceToken(user.sub, body);
    return ApiResponseDto.success(data, "Device token registered");
  }

  @Delete("device-token")
  @ApiOperation({ summary: "Unregister Expo push token (logout / permission revoked)" })
  @ApiResponse({ status: HttpStatus.OK, description: "Device token removed", type: DeviceTokenAckResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Token or platform is invalid" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Device could not be unregistered" })
  async unregisterToken(
    @CurrentUser() user: JwtPayload,
    @Body() body: RegisterDeviceTokenReqDto,
  ): Promise<ApiResponseDto<DeviceTokenAckResDto>> {
    const data = await this.notifications.unregisterDeviceToken(user.sub, body.token);
    return ApiResponseDto.success(data, "Device token removed");
  }

  @Get("preferences")
  @ApiOperation({ summary: "Get notification category preferences" })
  @ApiResponse({ status: HttpStatus.OK, description: "Preferences retrieved", type: NotificationPreferenceResDto })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Preferences could not be loaded" })
  async getPreferences(
    @CurrentUser() user: JwtPayload,
  ): Promise<ApiResponseDto<NotificationPreferenceResDto>> {
    const data = await this.notifications.getPreferences(user.sub);
    return ApiResponseDto.success(data, "Success");
  }

  @Patch("preferences")
  @ApiOperation({ summary: "Update notification category preferences" })
  @ApiResponse({ status: HttpStatus.OK, description: "Preferences updated", type: NotificationPreferenceResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "A preference value is not true or false" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Preferences could not be saved" })
  async updatePreferences(
    @CurrentUser() user: JwtPayload,
    @Body() body: UpdateNotificationPreferenceReqDto,
  ): Promise<ApiResponseDto<NotificationPreferenceResDto>> {
    const data = await this.notifications.updatePreferences(user.sub, body);
    return ApiResponseDto.success(data, "Preferences updated");
  }
}
