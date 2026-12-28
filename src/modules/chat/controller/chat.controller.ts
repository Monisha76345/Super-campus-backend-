import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { PaginationQueryDto } from "src/core/common/dto/pagination-query.req.dto";
import { ChatService } from "../service/chat.service";
import { CreateMessageReqDto } from "../dto/request/create-message.req.dto";
import { StartDirectChatReqDto } from "../dto/request/start-direct-chat.req.dto";
import { CreateGroupChatReqDto } from "../dto/request/create-group-chat.req.dto";
import { UpdateGroupChatReqDto } from "../dto/request/update-group-chat.req.dto";
import { SearchUsersQueryDto } from "../dto/request/search-users-query.req.dto";
import { ChatThreadResDto } from "../dto/response/chat-thread.res.dto";
import { ChatMessageResDto } from "../dto/response/chat-message.res.dto";
import { SearchUserResDto } from "../dto/response/search-user.res.dto";

@ApiTags("Chat")
@ApiBearerAuth()
@Controller("chat")
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get("threads")
  @ApiOperation({ summary: "List conversation threads for current user" })
  @ApiResponse({ status: HttpStatus.OK, description: "Threads retrieved, most recent activity first; pagination is in metadata.pagination", type: [ChatThreadResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "page or limit is not a whole number in range" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Conversations could not be loaded" })
  async getThreads(
    @CurrentUser() user: JwtPayload,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<ChatThreadResDto[]>> {
    const threads = await this.chatService.getThreads(user.sub, query);
    return ApiResponseDto.success(threads, "Threads retrieved successfully");
  }

  @Post("threads/direct")
  @ApiOperation({ summary: "Find or start a 1-on-1 direct conversation with a campus member" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Thread initialized", type: ChatThreadResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Body is invalid or the recipient is the current user" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Recipient user not found on this campus" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Conversation could not be started" })
  async startDirectChat(
    @CurrentUser() user: JwtPayload,
    @Body() body: StartDirectChatReqDto,
  ): Promise<ApiResponseDto<ChatThreadResDto>> {
    const thread = await this.chatService.startDirectChat(user.sub, body.recipientUserId);
    return ApiResponseDto.success(thread, "Thread initialized");
  }

  @Post("threads/group")
  @ApiOperation({ summary: "Create a new group conversation with multiple campus members" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Group created", type: ChatThreadResDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Body is invalid, the group name is empty, no other member was selected, or a member is not on this campus",
  })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Group chat could not be created" })
  async createGroupChat(
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateGroupChatReqDto,
  ): Promise<ApiResponseDto<ChatThreadResDto>> {
    const thread = await this.chatService.createGroupChat(
      user.sub,
      body.name,
      body.memberUserIds,
      body.photoKey,
    );
    return ApiResponseDto.success(thread, "Group created successfully");
  }

  @Get("threads/:threadId")
  @ApiOperation({ summary: "Get thread details and participants" })
  @ApiResponse({ status: HttpStatus.OK, description: "Thread details retrieved", type: ChatThreadResDto })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Current user is not a participant in the conversation" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Conversation thread not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Conversation could not be loaded" })
  async getThreadDetails(
    @CurrentUser() user: JwtPayload,
    @Param("threadId") threadId: string,
  ): Promise<ApiResponseDto<ChatThreadResDto>> {
    const thread = await this.chatService.getThreadDetails(user.sub, threadId);
    return ApiResponseDto.success(thread, "Thread details retrieved");
  }

  @Patch("threads/:threadId/group")
  @ApiOperation({ summary: "Edit group conversation name or members" })
  @ApiResponse({ status: HttpStatus.OK, description: "Group updated", type: ChatThreadResDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Body is invalid, the thread is not a group, the new name is empty, or removing would leave fewer than 2 participants",
  })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Current user is not a participant in the conversation" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Conversation thread not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Group chat could not be updated" })
  async updateGroup(
    @CurrentUser() user: JwtPayload,
    @Param("threadId") threadId: string,
    @Body() body: UpdateGroupChatReqDto,
  ): Promise<ApiResponseDto<ChatThreadResDto>> {
    const thread = await this.chatService.updateGroupChat(user.sub, threadId, body);
    return ApiResponseDto.success(thread, "Group updated successfully");
  }

  @Get("threads/:threadId/messages")
  @ApiOperation({ summary: "Get messages in a thread; page 1 is the newest messages, each page ordered oldest to newest" })
  @ApiResponse({ status: HttpStatus.OK, description: "Messages retrieved; pagination is in metadata.pagination", type: [ChatMessageResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "page or limit is not a whole number in range" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Current user is not a participant in the conversation" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Messages could not be loaded" })
  async getMessages(
    @CurrentUser() user: JwtPayload,
    @Param("threadId") threadId: string,
    @Query() query: PaginationQueryDto,
  ): Promise<ApiResponseDto<ChatMessageResDto[]>> {
    const messages = await this.chatService.getMessages(user.sub, threadId, query);
    return ApiResponseDto.success(messages, "Messages retrieved successfully");
  }

  @Post("threads/:threadId/messages")
  @ApiOperation({ summary: "Send a message into a thread (up to 2000 chars)" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "Message sent", type: ChatMessageResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Body is invalid or has neither content nor an attachment" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Current user is not a participant in the conversation" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "Conversation thread not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Message could not be sent" })
  async sendMessage(
    @CurrentUser() user: JwtPayload,
    @Param("threadId") threadId: string,
    @Body() body: CreateMessageReqDto,
  ): Promise<ApiResponseDto<ChatMessageResDto>> {
    const message = await this.chatService.sendMessage(user.sub, threadId, body.content || "", body.mediaUrl, body.mediaType);
    return ApiResponseDto.success(message, "Message sent successfully");
  }

  @Get("users/search")
  @ApiOperation({ summary: "Search campus members by Name or USN to start a chat" })
  @ApiResponse({ status: HttpStatus.OK, description: "Users found; page info is in metadata.pagination", type: [SearchUserResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Invalid query, page, or limit" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: "Campus members could not be searched" })
  async searchUsers(
    @CurrentUser() user: JwtPayload,
    @Query() query: SearchUsersQueryDto,
  ): Promise<ApiResponseDto<SearchUserResDto[]>> {
    const users = await this.chatService.searchUsers(user.sub, query);
    return ApiResponseDto.success(users, "Users found");
  }
}
