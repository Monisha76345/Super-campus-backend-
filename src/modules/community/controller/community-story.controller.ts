import { Body, Controller, Delete, Get, HttpStatus, Param, ParseUUIDPipe, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { COMMUNITY_API_DOCS } from "../constants/community.constants";
import { CreateStoryReqDto } from "../dto/request/create-story.req.dto";
import { ReplyStoryReqDto } from "../dto/request/reply-story.req.dto";
import { CommunityStoryResDto, StoryAuthorGroupResDto } from "../dto/response/community-story.res.dto";
import { PostDeletedResDto } from "../dto/response/post-deleted.res.dto";
import { StoryLikeResDto } from "../dto/response/story-like.res.dto";
import { StoryReplyResDto } from "../dto/response/story-reply.res.dto";
import { StoryViewedResDto } from "../dto/response/story-viewed.res.dto";
import { StoryViewerResDto } from "../dto/response/story-viewer.res.dto";
import { CommunityStoryService } from "../service/community-story.service";

@ApiTags("Community")
@ApiBearerAuth()
@Controller("community/stories")
export class CommunityStoryController {
  constructor(private readonly storyService: CommunityStoryService) {}

  @Post()
  @ApiOperation({ summary: "Share a 24-hour story (one photo or video)" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "The new story", type: CommunityStoryResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: COMMUNITY_API_DOCS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async createStory(
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateStoryReqDto,
  ): Promise<ApiResponseDto<CommunityStoryResDto>> {
    const story = await this.storyService.createStory(user, body);
    return ApiResponseDto.success(story, "Story shared successfully");
  }

  @Get()
  @ApiOperation({ summary: "Active stories grouped by author, own stories first, then unseen ones" })
  @ApiResponse({ status: HttpStatus.OK, description: "Story groups", type: [StoryAuthorGroupResDto] })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async listStories(@CurrentUser() user: JwtPayload): Promise<ApiResponseDto<StoryAuthorGroupResDto[]>> {
    const groups = await this.storyService.listStories(user);
    return ApiResponseDto.success(groups, "Stories retrieved successfully");
  }

  @Post(":id/view")
  @ApiOperation({ summary: "Mark a story as seen by the caller" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "The story is marked as seen", type: StoryViewedResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: COMMUNITY_API_DOCS.INVALID_ID })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: COMMUNITY_API_DOCS.STORY_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async markViewed(
    @CurrentUser() user: JwtPayload,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ApiResponseDto<StoryViewedResDto>> {
    const result = await this.storyService.markViewed(user, id);
    return ApiResponseDto.success(result, "Story marked as seen");
  }

  @Post(":id/like")
  @ApiOperation({ summary: "Like a story (idempotent)" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "The story is liked", type: StoryLikeResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: `${COMMUNITY_API_DOCS.INVALID_ID}, or ${COMMUNITY_API_DOCS.STORY_OWN_ACTION}` })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: COMMUNITY_API_DOCS.STORY_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async likeStory(
    @CurrentUser() user: JwtPayload,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ApiResponseDto<StoryLikeResDto>> {
    const result = await this.storyService.setLike(user, id, true);
    return ApiResponseDto.success(result, "Story liked");
  }

  @Delete(":id/like")
  @ApiOperation({ summary: "Remove the caller's like from a story (idempotent)" })
  @ApiResponse({ status: HttpStatus.OK, description: "The like is removed", type: StoryLikeResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: `${COMMUNITY_API_DOCS.INVALID_ID}, or ${COMMUNITY_API_DOCS.STORY_OWN_ACTION}` })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: COMMUNITY_API_DOCS.STORY_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async unlikeStory(
    @CurrentUser() user: JwtPayload,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ApiResponseDto<StoryLikeResDto>> {
    const result = await this.storyService.setLike(user, id, false);
    return ApiResponseDto.success(result, "Story like removed");
  }

  @Post(":id/reply")
  @ApiOperation({ summary: "Reply to a story; the reply is sent to the author as a direct message" })
  @ApiResponse({ status: HttpStatus.CREATED, description: "The reply was sent", type: StoryReplyResDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: `${COMMUNITY_API_DOCS.VALIDATION_FAILED}, ${COMMUNITY_API_DOCS.INVALID_ID}, or ${COMMUNITY_API_DOCS.STORY_OWN_ACTION}`,
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: COMMUNITY_API_DOCS.STORY_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async replyToStory(
    @CurrentUser() user: JwtPayload,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: ReplyStoryReqDto,
  ): Promise<ApiResponseDto<StoryReplyResDto>> {
    const result = await this.storyService.reply(user, id, body);
    return ApiResponseDto.success(result, "Reply sent");
  }

  @Get(":id/viewers")
  @ApiOperation({ summary: "Who viewed the caller's story, most recent first" })
  @ApiResponse({ status: HttpStatus.OK, description: "Story viewers", type: [StoryViewerResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: COMMUNITY_API_DOCS.INVALID_ID })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: COMMUNITY_API_DOCS.STORY_VIEWERS_FORBIDDEN })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: COMMUNITY_API_DOCS.STORY_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async listViewers(
    @CurrentUser() user: JwtPayload,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ApiResponseDto<StoryViewerResDto[]>> {
    const viewers = await this.storyService.listViewers(user, id);
    return ApiResponseDto.success(viewers, "Story viewers retrieved successfully");
  }

  @Delete(":id")
  @ApiOperation({ summary: "Soft delete a story" })
  @ApiResponse({ status: HttpStatus.OK, description: "The story was deleted", type: PostDeletedResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: COMMUNITY_API_DOCS.INVALID_ID })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: COMMUNITY_API_DOCS.STORY_DELETE_FORBIDDEN })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: COMMUNITY_API_DOCS.STORY_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async deleteStory(
    @CurrentUser() user: JwtPayload,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<ApiResponseDto<PostDeletedResDto>> {
    await this.storyService.deleteStory(user, id);
    return ApiResponseDto.success({ deleted: true }, "Story deleted successfully");
  }
}
