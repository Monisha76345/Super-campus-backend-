import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class FoodGeoAddressResDto {
  @ApiPropertyOptional()
  house?: string;

  @ApiPropertyOptional()
  city?: string;

  @ApiPropertyOptional()
  state?: string;

  @ApiPropertyOptional()
  pincode?: string;

  @ApiPropertyOptional()
  landmark?: string;
}

export class FoodAddressResDto {
  @ApiProperty()
  address_id: string;

  @ApiPropertyOptional()
  address_name?: string;

  @ApiPropertyOptional()
  pretty_address?: string;

  @ApiPropertyOptional()
  lat?: number;

  @ApiPropertyOptional()
  lon?: number;

  @ApiPropertyOptional({ type: FoodGeoAddressResDto })
  geo_addr?: FoodGeoAddressResDto;
}
