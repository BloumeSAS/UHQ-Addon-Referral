import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';

export class CodeDto {
  @IsString() @Length(1, 40) code!: string;
}

export class AttachDto {
  @IsString() @Length(1, 40) code!: string;
  @IsString() @Length(3, 200) email!: string;
}

export class InternalClaimDto {
  @IsString() @Length(1, 100) user_id!: string;
  @IsOptional() @IsString() @MaxLength(200) user_email?: string;
  @IsString() @Length(1, 40) code!: string;
}

export class VoidDto {
  @IsOptional() @IsString() @MaxLength(200) reason?: string;
}

export class SettingsDto {
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsOptional() @IsNumber() @Min(0) @Max(100) commission_percent?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(10000) commission_fixed?: number;
  @IsOptional() @IsIn(['shop', 'topup', 'both']) applies_to?: 'shop' | 'topup' | 'both';
  @IsOptional() @IsNumber() @Min(0) min_order?: number;
  @IsOptional() @IsNumber() @Min(0) max_orders_per_referral?: number;
  @IsOptional() @IsNumber() @Min(0) max_total_per_referrer?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(365) hold_days?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(10000) referee_bonus?: number;
  @IsOptional() @IsBoolean() allow_custom_code?: boolean;
  @IsOptional() @IsBoolean() allow_existing_customers?: boolean;
  @IsOptional() @IsString() @MaxLength(300) panel_url?: string;
}
