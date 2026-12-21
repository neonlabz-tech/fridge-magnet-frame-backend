import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type OrderDocument = Order & Document;

export enum OrderStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  SHIPPED = 'SHIPPED',
  DELIVERED = 'DELIVERED',
  CANCELED = 'CANCELED',
}

export const ORDER_TYPES = [
  'Lead',
  'Event',
  'Gift shop',
  'Studio',
  'DJ',
  'Event hall',
  'Influencer',
] as const;

export type OrderType = (typeof ORDER_TYPES)[number];

@Schema({ timestamps: true })
export class Order {
  @Prop({ required: true, unique: true })
  orderId!: string;

  @Prop({ required: true })
  customerName!: string;

  @Prop({ required: true })
  customerId!: string;

  // Optional on staff (direct) orders: an internal placeholder address is stored instead.
  @Prop({ default: '' })
  email!: string;

  @Prop()
  phone?: string;

  @Prop({ required: true })
  qty!: number;

  @Prop({ required: true })
  totalValue!: number;

  @Prop({ default: 0 })
  deliveryFee!: number;

  @Prop({ default: 'Lead', enum: ORDER_TYPES })
  orderType?: string;

  @Prop({ default: OrderStatus.PENDING })
  status!: OrderStatus;

  /** When the order was marked DELIVERED (starts the customer-photo retention period). */
  @Prop()
  deliveredAt?: Date;

  /** Set once the customer's uploaded photos were removed from storage. */
  @Prop()
  imagesDeletedAt?: Date;

  @Prop()
  adminNote?: string;

  @Prop()
  paymentMethod?: string;

  @Prop({ default: 'pending', enum: ['paid', 'pending', 'failed', 'refunded'] })
  paymentStatus!: string;

  /** Bank transfer slip image (stored in Cloudflare R2 under receipts/). */
  @Prop()
  paymentSlipUrl?: string;

  @Prop()
  shippingAddress?: string;

  @Prop()
  district?: string;

  @Prop({ type: [Object], default: [] })
  items?: {
    productId?: string;
    sku?: string;
    name?: string;
    price?: number;
    quantity?: number;
    uploadedImages?: string[];
    primaryImage?: string;
    frameType?: string;
    colorOption?: string;
  }[];
}

export const OrderSchema = SchemaFactory.createForClass(Order);
