import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { ActivationTokenResDto } from "src/modules/user/dto/response/activation-token.res.dto";
import { OtpSentResDto } from "src/modules/user/dto/response/otp-sent.res.dto";
import { API_ERROR_DESCRIPTIONS } from "../common/constants/api-docs.constants";
import { ApiResponseDto } from "../common/dto/api-response.dto";
import { CurrentUser, JwtPayload } from "../common/decorators/current-user.decorator";
import { Public } from "../common/decorators/public.decorator";
import { AuthService } from "./auth.service";
import { DirectoryResDto } from "src/modules/user/dto/response/directory.res.dto";
import { ActivateOtpReqDto } from "./dto/activate-otp.req.dto";
import { ActivateVerifyReqDto } from "./dto/activate-verify.req.dto";
import { AlumniClaimReqDto } from "./dto/alumni-claim.req.dto";
import { AlumniOtpReqDto } from "./dto/alumni-otp.req.dto";
import { AlumniVerifyReqDto } from "./dto/alumni-verify.req.dto";
import { AppleLinkRequestOtpReqDto } from "./dto/apple-link-request-otp.req.dto";
import { AppleLinkVerifyReqDto } from "./dto/apple-link-verify.req.dto";
import { AppleLoginReqDto } from "./dto/apple-login.req.dto";
import { AppleLoginResDto } from "./dto/apple-login.res.dto";
import { ChangePasswordReqDto } from "./dto/change-password.req.dto";
import { ForgotPasswordOtpReqDto } from "./dto/forgot-password-otp.req.dto";
import { ForgotPasswordVerifyReqDto } from "./dto/forgot-password-verify.req.dto";
import { ForgotPasswordResetReqDto } from "./dto/forgot-password-reset.req.dto";
import { GoogleLoginReqDto } from "./dto/google-login.req.dto";
import { ResetTokenResDto } from "./dto/reset-token.res.dto";
import { LoginReqDto } from "./dto/login.req.dto";
import { LoginResDto } from "./dto/login.res.dto";
import { SetPasswordReqDto } from "./dto/set-password.req.dto";

@ApiTags("Auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Login",
    description:
      "Email and password. Campus accounts are created from the college directory. A local development account is used only when that email is not on the directory.",
  })
  @ApiOkResponse({ description: "JWT access token" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: API_ERROR_DESCRIPTIONS.VALIDATION_FAILED })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: "Wrong credentials, or the account is disabled, pending approval, or not activated yet",
  })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async login(@Body() body: LoginReqDto): Promise<ApiResponseDto<LoginResDto>> {
    return ApiResponseDto.success(await this.authService.login(body), "Success");
  }

  @Public()
  @Post("activate/otp")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Send a first-login code to a college email" })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Validation failed, or the account is disabled, already active, or cannot be activated",
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The college email is not on the campus list" })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: "The verification email could not be sent" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async activateOtp(@Body() body: ActivateOtpReqDto): Promise<ApiResponseDto<OtpSentResDto>> {
    return ApiResponseDto.success(await this.authService.requestActivation(body.email), "Success");
  }

  @Public()
  @Post("activate/verify")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Check the first-login code" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: API_ERROR_DESCRIPTIONS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: "The code is invalid or expired" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async activateVerify(@Body() body: ActivateVerifyReqDto): Promise<ApiResponseDto<ActivationTokenResDto>> {
    return ApiResponseDto.success(await this.authService.verifyActivation(body.email, body.otp), "Success");
  }

  @Public()
  @Post("activate/password")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Set a password and open the session" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: "Validation failed, or the account is already active" })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: "The activation token has expired" })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: "The email is already registered to another campus" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async activatePassword(@Body() body: SetPasswordReqDto): Promise<ApiResponseDto<LoginResDto>> {
    return ApiResponseDto.success(await this.authService.completeActivation(body.activationToken, body.password), "Success");
  }

  @Public()
  @Post("forgot-password/otp")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Send a password reset verification code to registered college email" })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Validation failed, or the account is disabled or not activated yet",
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The college email is not registered on the campus list" })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: "The verification email could not be sent" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async forgotPasswordOtp(@Body() body: ForgotPasswordOtpReqDto): Promise<ApiResponseDto<OtpSentResDto>> {
    return ApiResponseDto.success(await this.authService.requestPasswordReset(body.email), "Success");
  }

  @Public()
  @Post("forgot-password/verify")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Verify the password reset code and receive a resetToken" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: API_ERROR_DESCRIPTIONS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: "The code is invalid or expired" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async forgotPasswordVerify(@Body() body: ForgotPasswordVerifyReqDto): Promise<ApiResponseDto<ResetTokenResDto>> {
    return ApiResponseDto.success(await this.authService.verifyPasswordReset(body.email, body.otp), "Success");
  }

  @Public()
  @Post("forgot-password/reset")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Reset password with the resetToken and open a session" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: API_ERROR_DESCRIPTIONS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: "The reset token has expired or the account no longer exists" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async forgotPasswordReset(@Body() body: ForgotPasswordResetReqDto): Promise<ApiResponseDto<LoginResDto>> {
    return ApiResponseDto.success(
      await this.authService.completePasswordReset(body.resetToken, body.password),
      "Password reset successfully",
    );
  }

  @Public()
  @Post("alumni/claim")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Submit an alumni USN and mobile number",
    description: "Saves the mobile number and waits for a campus admin to approve it. No session is opened.",
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Validation failed, the USN is not an alumni record, the account is disabled, or it is already approved",
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The USN is not on the campus list" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async alumniClaim(@Body() body: AlumniClaimReqDto): Promise<ApiResponseDto<DirectoryResDto>> {
    return ApiResponseDto.success(await this.authService.claimAlumni(body.usn, body.mobile, body.tenantId), "Success");
  }

  @Public()
  @Post("alumni/otp")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Send a code to an approved alumni mobile number" })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Validation failed, the alumni record is not approved, or the mobile number does not match",
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The USN is not on the campus list" })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: "The verification code could not be delivered" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async alumniOtp(@Body() body: AlumniOtpReqDto): Promise<ApiResponseDto<OtpSentResDto>> {
    return ApiResponseDto.success(
      await this.authService.requestAlumniOtp(body.usn, body.mobile, body.tenantId),
      "Success",
    );
  }

  @Public()
  @Post("alumni/verify")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Confirm the alumni code, set a password, and open the session" })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Validation failed, or the alumni account is not approved yet",
  })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: "The code is invalid or expired" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The USN is not on the campus list" })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: "The USN is already an active alumni account" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async alumniVerify(@Body() body: AlumniVerifyReqDto): Promise<ApiResponseDto<LoginResDto>> {
    return ApiResponseDto.success(
      await this.authService.completeAlumni(body.usn, body.mobile, body.otp, body.password, body.tenantId),
      "Success",
    );
  }

  @Post("change-password")
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Replace the signed-in account password" })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: API_ERROR_DESCRIPTIONS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: API_ERROR_DESCRIPTIONS.UNAUTHENTICATED })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The signed-in account was not found" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async changePassword(
    @CurrentUser() user: JwtPayload,
    @Body() body: ChangePasswordReqDto,
  ): Promise<ApiResponseDto<null>> {
    await this.authService.changePassword(user.sub, body.password);
    return ApiResponseDto.success(null, "Success");
  }

  @Public()
  @Post("google")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Google Sign-In (@nmit.ac.in / @nitte.edu.in)",
    description:
      "Verifies a Google ID token, enforces @nmit.ac.in or @nitte.edu.in, activates PENDING campus directory accounts, and opens a session.",
  })
  @ApiOkResponse({ type: LoginResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: API_ERROR_DESCRIPTIONS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: "Google ID token invalid/expired or account disabled" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Only @nmit.ac.in and @nitte.edu.in accounts are allowed" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "The Google account email is not on the campus list" })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: "Google Sign-In is not configured on the server" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async loginWithGoogle(@Body() body: GoogleLoginReqDto): Promise<ApiResponseDto<LoginResDto>> {
    return ApiResponseDto.success(await this.authService.loginWithGoogle(body), "Success");
  }

  @Public()
  @Post("apple")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Sign in with Apple (iOS)",
    description:
      "Verifies an Apple identity token. Signs in immediately if already linked or if Apple provides a verified @nmit.ac.in/@nitte.edu.in email; otherwise returns a short-lived linkToken.",
  })
  @ApiOkResponse({ type: AppleLoginResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: API_ERROR_DESCRIPTIONS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: "Apple identity token invalid/expired or account disabled" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Alumni accounts must complete USN verification first" })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: "Account already linked to a different Apple ID" })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: "Sign in with Apple is not configured on the server" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async loginWithApple(@Body() body: AppleLoginReqDto): Promise<ApiResponseDto<AppleLoginResDto>> {
    return ApiResponseDto.success(await this.authService.loginWithApple(body), "Success");
  }

  @Public()
  @Post("apple/link/request-otp")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Send OTP to link an Apple ID to a college account",
    description: "Validates the @nmit.ac.in or @nitte.edu.in directory email and sends a 6-digit verification code.",
  })
  @ApiOkResponse({ type: OtpSentResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: API_ERROR_DESCRIPTIONS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: "The Apple link session expired or the account is disabled" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Only @nmit.ac.in and @nitte.edu.in emails are allowed" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "This college email is not on the campus list" })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: "Either the Apple ID or college account is already linked" })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: "The verification email could not be sent" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async requestAppleLinkOtp(@Body() body: AppleLinkRequestOtpReqDto): Promise<ApiResponseDto<OtpSentResDto>> {
    return ApiResponseDto.success(await this.authService.requestAppleLinkOtp(body), "Success");
  }

  @Public()
  @Post("apple/link/verify")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Verify OTP and complete Apple Sign-In account linking",
    description: "Confirms the 6-digit code sent to the college email, persists appleSub, and returns the app session.",
  })
  @ApiOkResponse({ type: LoginResDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: API_ERROR_DESCRIPTIONS.VALIDATION_FAILED })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, description: "Invalid or expired link token or verification code" })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: "Only @nmit.ac.in and @nitte.edu.in emails are allowed" })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: "This college email is not on the campus list" })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: "Either the Apple ID or college account is already linked" })
  @ApiResponse({ status: HttpStatus.INTERNAL_SERVER_ERROR, description: API_ERROR_DESCRIPTIONS.SERVER_ERROR })
  async verifyAppleLink(@Body() body: AppleLinkVerifyReqDto): Promise<ApiResponseDto<LoginResDto>> {
    return ApiResponseDto.success(await this.authService.verifyAppleLink(body), "Success");
  }
}
