import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsNumber, IsObject, IsOptional, IsString, ValidateNested } from "class-validator";

export class GeoAddrReqDto {
  @ApiProperty()
  @IsString({ message: "house must be text" })
  house: string;

  @ApiProperty()
  @IsString({ message: "city must be text" })
  city: string;

  @ApiProperty()
  @IsString({ message: "state must be text" })
  state: string;

  @ApiProperty()
  @IsString({ message: "pincode must be text" })
  pincode: string;

  @ApiProperty()
  @IsString({ message: "landmark must be text" })
  landmark: string;
}

export class CreateFoodAddressReqDto {
  @ApiProperty({ example: "Hostel" })
  @IsString({ message: "address_name must be text" })
  address_name: string;

  @ApiProperty({ example: "Block A, NMIT Hostel, Bengaluru" })
  @IsString({ message: "pretty_address must be text" })
  pretty_address: string;

  @ApiProperty({ example: 13.128 })
  @IsNumber({}, { message: "lat must be a number" })
  lat: number;

  @ApiProperty({ example: 77.587 })
  @IsNumber({}, { message: "lon must be a number" })
  lon: number;

  @ApiProperty({ type: GeoAddrReqDto })
  @IsObject({ message: "geo_addr must be an object" })
  @ValidateNested({ message: "geo_addr must be a valid address object" })
  @Type(() => GeoAddrReqDto)
  geo_addr: GeoAddrReqDto;
}

export class UpdateFoodAddressReqDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: "address_name must be text" })
  address_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: "pretty_address must be text" })
  pretty_address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({}, { message: "lat must be a number" })
  lat?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({}, { message: "lon must be a number" })
  lon?: number;

  @ApiPropertyOptional({ type: GeoAddrReqDto })
  @IsOptional()
  @IsObject({ message: "geo_addr must be an object" })
  @ValidateNested({ message: "geo_addr must be a valid address object" })
  @Type(() => GeoAddrReqDto)
  geo_addr?: GeoAddrReqDto;
}
