import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { CurrentUser, JwtPayload } from "src/core/common/decorators/current-user.decorator";
import { ApiResponseDto } from "src/core/common/dto/api-response.dto";
import { COMMUNITY_API_DOCS } from "../constants/community.constants";
import { AddCommentDto } from "../dto/request/add-comment.req.dto";
import { CreatePostDto } from "../dto/request/create-post.req.dto";
import { PostQueryDto } from "../dto/request/post-query.req.dto";
import {
  CommunityPostResDto,
  MySubmissionsResDto,
} from "../dto/response/community-post.res.dto";
import { PostDeletedResDto } from "../dto/response/post-deleted.res.dto";
import { PostLikeResDto } from "../dto/response/post-like.res.dto";
import { CommunityService } from "../service/community.service";

@ApiTags("Community")
@ApiBearerAuth()
@Controller("community")
export class CommunityController {
  constructor(private readonly communityService: CommunityService) {}

  @Post("posts")
  @ApiOperation({ summary: "Create a new post in the campus community feed" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: COMMUNITY_API_DOCS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async createPost(
    @CurrentUser() user: JwtPayload,
    @Body() body: CreatePostDto,
  ): Promise<ApiResponseDto<CommunityPostResDto>> {
    const post = await this.communityService.createPost(user, body);
    return ApiResponseDto.success(post, "Post created successfully");
  }

  @Get("posts")
  @ApiOperation({ summary: "Get live campus community feed" })
  @ApiResponse({ status: HttpStatus.OK, description: "One page of approved posts, newest first", type: [CommunityPostResDto] })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: COMMUNITY_API_DOCS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async getFeed(
    @CurrentUser() user: JwtPayload,
    @Query() query: PostQueryDto,
  ): Promise<ApiResponseDto<CommunityPostResDto[]>> {
    const feed = await this.communityService.getFeed(user, query);
    return ApiResponseDto.success(feed, "Feed retrieved successfully");
  }

  @Get("my-submissions")
  @ApiOperation({ summary: "Get user's submitted posts and status breakdown" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async getMySubmissions(
    @CurrentUser() user: JwtPayload,
  ): Promise<ApiResponseDto<MySubmissionsResDto>> {
    const result = await this.communityService.getMySubmissions(user);
    return ApiResponseDto.success(result, "Submissions retrieved successfully");
  }

  @Post("posts/:id/like")
  @ApiOperation({ summary: "Toggle like on a community post" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: COMMUNITY_API_DOCS.POST_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async toggleLike(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ): Promise<ApiResponseDto<PostLikeResDto>> {
    const result = await this.communityService.toggleLike(user, id);
    return ApiResponseDto.success(result, "Post like updated");
  }

  @Post("posts/:id/comments")
  @ApiOperation({ summary: "Add a comment to a community post" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: COMMUNITY_API_DOCS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: COMMUNITY_API_DOCS.POST_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async addComment(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() body: AddCommentDto,
  ): Promise<ApiResponseDto<CommunityPostResDto>> {
    const updated = await this.communityService.addComment(user, id, body);
    return ApiResponseDto.success(updated, "Comment added successfully");
  }

  @Delete("posts/:id")
  @ApiOperation({ summary: "Soft delete a community post" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: COMMUNITY_API_DOCS.DELETE_FORBIDDEN })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: COMMUNITY_API_DOCS.POST_NOT_FOUND })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: COMMUNITY_API_DOCS.SERVER_ERROR })
  async deletePost(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
  ): Promise<ApiResponseDto<PostDeletedResDto>> {
    await this.communityService.deletePost(user, id);
    return ApiResponseDto.success({ deleted: true }, "Post deleted successfully");
  }
}
