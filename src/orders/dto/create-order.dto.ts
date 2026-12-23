import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { ORDER_TYPES } from '../schemas/order.schema';

class CreateOrderItemDto {
  @IsOptional()
  @IsString()
  productId?: string;

  @IsString()
  name?: string;

  @IsNumber()
  price?: number;

  @IsNumber()
  quantity?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  uploadedImages?: string[];

  @IsOptional()
  @IsString()
  primaryImage?: string;

  @IsOptional()
  @IsString()
  frameType?: string;

  @IsOptional()
  @IsString()
  colorOption?: string;
}

export class CreateOrderDto {
  @IsString()
  orderId?: string;

  @IsString()
  customerName?: string;

  @IsOptional()
  @IsString()
  customerId?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsNumber()
  qty?: number;

  @IsNumber()
  totalValue?: number;

  @IsOptional()
  @IsNumber()
  deliveryFee?: number;

  @IsString()
  shippingAddress?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsString()
  adminNote?: string;

  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @IsOptional()
  @IsIn(['paid', 'pending', 'failed', 'refunded'])
  paymentStatus?: string;

  // Uploaded bank transfer receipt (required for website bank transfer orders).
  @IsOptional()
  @IsString()
  paymentSlipUrl?: string;

  // 'direct' = order entered by staff in the dashboard (Direct Order).
  @IsOptional()
  @IsString()
  orderSource?: string;

  @IsOptional()
  @IsIn(ORDER_TYPES)
  orderType?: string;

  @IsOptional()
  @IsArray()
  uploadedImages?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items?: CreateOrderItemDto[];
}
