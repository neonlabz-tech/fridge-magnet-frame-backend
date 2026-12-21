import {
  Injectable,
  ConflictException,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User } from '../schemas/user.schema';
import { Order, OrderDocument } from '../orders/schemas/order.schema';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<User>,
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
  ) {}

  // ── Order statistics per customer (matched by e-mail) ─────────────────────

  private async orderStatsByEmail(emails: string[]) {
    const stats = new Map<string, { totalOrders: number; totalAmount: number; activeOrders: number }>();
    const list = [...new Set(emails.filter(Boolean).map((e) => e.trim().toLowerCase()))];
    if (!list.length) return stats;

    const rows: { _id: string; totalOrders: number; totalAmount: number; activeOrders: number }[] =
      await this.orderModel.aggregate([
        {
          $addFields: {
            _email: { $toLower: '$email' },
            _status: { $toUpper: '$status' },
            _orderType: { $toLower: { $ifNull: ['$orderType', ''] } },
          },
        },
        { $match: { _email: { $in: list } } },
        {
          $group: {
            _id: '$_email',
            totalOrders: { $sum: 1 },
            totalAmount: {
              $sum: {
                $cond: [
                  { $or: [{ $eq: ['$_status', 'CANCELED'] }, { $eq: ['$_orderType', 'influencer'] }] },
                  0,
                  { $ifNull: ['$totalValue', 0] },
                ],
              },
            },
            activeOrders: {
              $sum: { $cond: [{ $in: ['$_status', ['PENDING', 'PROCESSING', 'SHIPPED']] }, 1, 0] },
            },
          },
        },
      ]);

    rows.forEach((r) =>
      stats.set(r._id, {
        totalOrders: r.totalOrders,
        totalAmount: r.totalAmount,
        activeOrders: r.activeOrders,
      }),
    );
    return stats;
  }

  private async serializeCustomerWithStats(user: any) {
    const stats = await this.orderStatsByEmail([user?.email ?? '']);
    return this.serializeCustomer(user, stats.get(String(user?.email ?? '').toLowerCase()));
  }

  // ── Core auth methods ─────────────────────────────────────────────────────

  async create(
    email: string,
    password: string,
    role: string = 'user',
    fullName?: string,
    customerFields?: {
      phoneNumber?: string;
      customerAddress?: string;
      customerId?: string;
      registrationType?: 'website' | 'manual';
      emailVerified?: boolean;
    },
  ): Promise<User> {
    const hashedPassword = await bcrypt.hash(password, 10);
    const createdUser = new this.userModel({
      email,
      password: hashedPassword,
      role,
      fullName,
      ...(customerFields ?? {}),
    });
    return createdUser.save();
  }

  async customerIdsByEmail(emails: string[]): Promise<Map<string, string>> {
    if (!emails.length) return new Map();
    const users = await this.userModel.find({ email: { $in: [...new Set(emails)] } })
      .select('email customerId').lean().exec();
    return new Map(users.map(user => [user.email, user.customerId || '']));
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userModel.findOne({ email }).exec();
  }

  async findByResetToken(token: string): Promise<User | null> {
    const hashedToken = crypto
      .createHash('sha256')
      .update(token.trim())
      .digest('hex');
    return this.userModel.findOne({ passwordResetToken: hashedToken }).exec();
  }

  async findByActivationToken(token: string): Promise<User | null> {
    const hashedToken = crypto
      .createHash('sha256')
      .update(token.trim())
      .digest('hex');
    return this.userModel.findOne({ activationToken: hashedToken }).exec();
  }

  async findAll(): Promise<User[]> {
    return this.userModel.find().select('-password').exec();
  }

  async findById(id: string): Promise<User | null> {
    return this.userModel.findById(id).select('-password').exec();
  }

  async updateActiveStatus(id: string, isActive: boolean): Promise<User | null> {
    return this.userModel
      .findByIdAndUpdate(id, { $set: { isActive } }, { new: true })
      .select('-password')
      .exec();
  }

  async findByIdWithPassword(id: string): Promise<User | null> {
    return this.userModel.findById(id).exec();
  }

  async updateProfile(
    id: string,
    update: Partial<
      Pick<
        User,
        | 'fullName'
        | 'email'
        | 'bio'
        | 'avatar'
        | 'twoFactorEnabled'
        | 'phoneNumber'
        | 'customerAddress'
      >
    >,
  ): Promise<User | null> {
    return this.userModel
      .findByIdAndUpdate(id, { $set: update }, { new: true })
      .select('-password')
      .exec();
  }

  async updateAvatar(
    id: string,
    avatar: string,
    avatarPublicId: string,
  ): Promise<User | null> {
    return this.userModel
      .findByIdAndUpdate(id, { $set: { avatar, avatarPublicId } }, { new: true })
      .select('-password')
      .exec();
  }

  async updatePassword(id: string, newHashedPassword: string): Promise<void> {
    await this.userModel
      .findByIdAndUpdate(id, { $set: { password: newHashedPassword } })
      .exec();
  }

  async createAdmin(email: string, password: string): Promise<User> {
    return this.create(email, password, 'admin');
  }

  // ── Low-level customer helpers ────────────────────────────────────────────

  async findAllByRole(role: string): Promise<User[]> {
    return this.userModel
      .find({ role })
      .select('-password')
      .sort({ createdAt: -1 })
      .exec();
  }

  async findCustomerByIdOrCustomerId(id: string): Promise<User | null> {
    if (id.startsWith('#CUST-') || id.startsWith('CUST-')) {
      const normalised = id.startsWith('#') ? id : `#${id}`;
      return this.userModel
        .findOne({ customerId: normalised, role: 'user' })
        .select('-password')
        .exec();
    }

    if (Types.ObjectId.isValid(id)) {
      return this.userModel
        .findOne({ _id: id, role: 'user' })
        .select('-password')
        .exec();
    }

    return null;
  }

  async updateCustomerFields(
    id: string,
    fields: Partial<Pick<User, 'fullName' | 'phoneNumber' | 'customerAddress' | 'isActive'>>,
  ): Promise<User | null> {
    return this.userModel
      .findByIdAndUpdate(id, { $set: fields }, { new: true })
      .select('-password')
      .exec();
  }

  async generateAndAssignCustomerId(userId: string): Promise<string> {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new Error(`User ${userId} not found`);
    if (user.customerId) return user.customerId;

    const generate = () =>
      `#CUST-${Math.floor(1000 + Math.random() * 9000)}`;

    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = generate();
      const clash = await this.userModel
        .findOne({ customerId: candidate })
        .exec();
      if (!clash) {
        user.customerId = candidate;
        await user.save();
        return candidate;
      }
    }

    throw new Error('Failed to generate a unique customerId after 10 retries');
  }

  async findCustomerByEmail(email: string): Promise<User | null> {
    return this.userModel
      .findOne({ email: email.toLowerCase(), role: 'user' })
      .select('-password')
      .exec();
  }

  // ── Customer serialization & phone helpers ────────────────────────────────

  private serializeCustomer(
    user: any,
    stats?: { totalOrders: number; totalAmount: number; activeOrders: number },
  ) {
    // Staff-created customers are 'manual' and never verified; website sign-ups are
    // verified once the activation link was used (older records: no activation token left).
    const registrationType: 'website' | 'manual' =
      user.registrationType === 'manual' ? 'manual' : 'website';
    const emailVerified =
      registrationType === 'manual'
        ? false
        : (user.emailVerified ?? !user.activationToken);

    return {
      _id: user._id,
      recordId: user._id,
      customerId: user.customerId ?? '',
      customerName: user.fullName ?? user.email?.split('@')[0] ?? 'Customer',
      emailAddress: String(user.email ?? '').endsWith(UsersService.NO_EMAIL_DOMAIN) ? '' : user.email,
      phoneNumber: user.phoneNumber ?? 'Not provided',
      customerAddress: user.customerAddress ?? 'Not provided',
      isActive: user.isActive === true,
      createdAt: user.createdAt,
      source: 'user' as const,
      registrationType,
      type: registrationType === 'manual' ? 'Manual' : 'Website',
      emailVerified,
      totalOrders: stats?.totalOrders ?? 0,
      totalAmount: stats?.totalAmount ?? 0,
      activeOrders: stats?.activeOrders ?? 0,
    };
  }

  normalisePhone(raw?: string): string {
    if (!raw) return '0000000000';
    const digits = raw.replace(/\D/g, '');
    if (digits.startsWith('94') && digits.length === 11) {
      return `0${digits.slice(2)}`;
    }
    return digits.length >= 10 ? digits.slice(-10) : '0000000000';
  }

  // ── Customer CRUD (called by CustomersController) ─────────────────────────

  /** Manual customers may have no email; a unique internal placeholder keeps the record valid. */
  static readonly NO_EMAIL_DOMAIN = '@manual.magnify.local';

  private async assertPhoneOk(phone: string, exceptId?: string) {
    if (!/^\d{10}$/.test(phone ?? '')) {
      throw new BadRequestException('Phone number must contain exactly 10 digits');
    }
    const clash = await this.userModel.findOne({ phoneNumber: phone, role: 'user' }).exec();
    if (clash && (clash._id as any).toString() !== exceptId) {
      throw new ConflictException(
        `This phone number is already used by customer ${clash.customerId || clash.fullName || ''}`.trim(),
      );
    }
  }

  async createCustomer(dto: CreateCustomerDto): Promise<any> {
    if (!dto.customerName || dto.customerName.trim().length < 2) {
      throw new BadRequestException('Full name is required');
    }
    if (!dto.customerAddress || dto.customerAddress.trim().length < 5) {
      throw new BadRequestException('Shipping address is required');
    }
    await this.assertPhoneOk(dto.phoneNumber);
    const given = (dto.emailAddress ?? '').trim();
    if (given && !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(given)) {
      throw new BadRequestException('Email should be in a valid format like user@example.com');
    }
    const email = (given || `${dto.phoneNumber}${UsersService.NO_EMAIL_DOMAIN}`).toLowerCase();

    const existing = await this.findByEmail(email);
    if (existing) {
      throw new ConflictException(
        `Customer with email "${email}" already exists`,
      );
    }

    const randomPassword = crypto.randomUUID();
    const user = await this.create(email, randomPassword, 'user', dto.customerName, {
      phoneNumber: dto.phoneNumber,
      customerAddress: dto.customerAddress,
      isActive: true,
      registrationType: 'manual',
      emailVerified: false,
    } as any);

    await this.generateAndAssignCustomerId((user._id as any).toString());

    const fresh = await this.findById((user._id as any).toString());
    return this.serializeCustomer(fresh);
  }

  async findCustomerByEmailAddress(email: string): Promise<any | null> {
    const user = await this.findCustomerByEmail(email);
    return user ? this.serializeCustomerWithStats(user) : null;
  }

  async findAllCustomers(
    page: number = 1,
    limit: number = 10,
  ): Promise<{
    data: any[];
    total: number;
    activeTotal: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const filter = { role: 'user' };
    const [pageUsers, total, activeTotal] = await Promise.all([
      this.userModel.find(filter).select('-password').sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit).limit(limit).exec(),
      this.userModel.countDocuments(filter).exec(),
      this.userModel.countDocuments({ ...filter, isActive: true }).exec(),
    ]);
    // Older customers saved without an id get one now, so the list never shows the database id.
    for (const u of pageUsers) {
      if (!u.customerId) {
        try {
          u.customerId = await this.generateAndAssignCustomerId((u._id as any).toString());
        } catch {
          /* keep going - the list still loads */
        }
      }
    }
    const stats = await this.orderStatsByEmail(pageUsers.map((u) => u.email));
    const data = pageUsers.map((u) =>
      this.serializeCustomer(u, stats.get(String(u.email ?? '').toLowerCase())),
    );

    return {
      data,
      total,
      activeTotal,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOneCustomer(id: string): Promise<any> {
    const user = await this.findCustomerByIdOrCustomerId(id);
    if (!user) throw new NotFoundException(`Customer with ID "${id}" not found`);
    return this.serializeCustomerWithStats(user);
  }

  async updateCustomer(id: string, dto: UpdateCustomerDto): Promise<any> {
    const existing = await this.findCustomerByIdOrCustomerId(id);
    if (!existing) throw new NotFoundException(`Customer with ID "${id}" not found`);

    if (dto.emailAddress) {
      const clash = await this.findByEmail(dto.emailAddress.toLowerCase());
      if (
        clash &&
        (clash._id as any).toString() !== (existing._id as any).toString()
      ) {
        throw new ConflictException(
          `Customer with email "${dto.emailAddress}" already exists`,
        );
      }
    }

    if (dto.phoneNumber !== undefined && dto.phoneNumber !== existing.phoneNumber) {
      await this.assertPhoneOk(dto.phoneNumber, (existing._id as any).toString());
    }

    const fields: Record<string, any> = {};
    if (dto.customerName !== undefined) fields.fullName = dto.customerName;
    if (dto.emailAddress !== undefined)
      fields.email = dto.emailAddress.toLowerCase();
    if (dto.phoneNumber !== undefined) fields.phoneNumber = dto.phoneNumber;
    if (dto.customerAddress !== undefined)
      fields.customerAddress = dto.customerAddress;

    const updated = await this.updateCustomerFields(
      (existing._id as any).toString(),
      fields,
    );
    return this.serializeCustomer(updated);
  }

  async removeCustomer(id: string): Promise<any> {
    const existing = await this.findCustomerByIdOrCustomerId(id);
    if (!existing) throw new NotFoundException(`Customer with ID "${id}" not found`);

    const updated = await this.updateCustomerFields(
      (existing._id as any).toString(),
      { isActive: false },
    );
    return this.serializeCustomer(updated);
  }

  async setCustomerActiveStatus(
    id: string,
    isActive: boolean,
    _source: 'user' | 'customer',
  ): Promise<any> {
    const existing = await this.findCustomerByIdOrCustomerId(id);

    if (!existing) {
      const byId = await this.updateActiveStatus(id, isActive);
      if (!byId) throw new NotFoundException(`Customer with ID "${id}" not found`);
      return byId;
    }

    const updated = await this.updateActiveStatus(
      (existing._id as any).toString(),
      isActive,
    );
    return this.serializeCustomer(updated);
  }

  async updateCustomerByToken(token: string, dto: UpdateCustomerDto): Promise<any> {
    const user = await this.findByActivationToken(token);
    if (!user) throw new UnauthorizedException('Invalid activation token');

    // Link used again after activation: nothing changes, the account stays activated.
    if (user.emailVerified === true) {
      if (user.isActive !== true) {
        // Disabled by an admin: an old mail link must not switch the account back on.
        throw new UnauthorizedException('This account is disabled. Please contact support.');
      }
      if (!user.customerId) {
        await this.generateAndAssignCustomerId((user._id as any).toString());
      }
      const current = await this.findById((user._id as any).toString());
      return {
        ...this.serializeCustomer(current ?? user),
        alreadyActivated: true,
      };
    }

    if (user.activationExpires && user.activationExpires < new Date()) {
      throw new UnauthorizedException('This activation link has expired.');
    }

    // Clicking the mail link is what verifies the address. The hashed token is kept so a
    // second click is answered with "already activated" instead of "invalid link".
    const updated = await this.userModel
      .findByIdAndUpdate(
        user._id,
        {
          $set: { isActive: true, emailVerified: true },
        },
        { new: true },
      )
      .select('-password')
      .exec();

    // Give the newly verified customer their #CUST-xxxx id right away.
    if (!user.customerId) {
      await this.generateAndAssignCustomerId((user._id as any).toString());
    }
    const fresh = await this.findById((user._id as any).toString());
    return this.serializeCustomer(fresh ?? updated);
  }

  // ── Methods called by AuthService / OrdersService ─────────────────────────

  async ensureForRegisteredUser(user: {
    email: string;
    fullName?: string;
  }): Promise<any> {
    const existing = await this.findByEmail(user.email);
    if (!existing || existing.role !== 'user') return null;

    if (!existing.customerId) {
      await this.generateAndAssignCustomerId((existing._id as any).toString());
    }

    const fresh = await this.findById((existing._id as any).toString());
    return this.serializeCustomer(fresh);
  }

  async updateFromOrder(order: {
    email: string;
    customerName: string;
    phone?: string;
    shippingAddress: string;
    manual?: boolean;
    /** Client id of a converted lead (CL-001): used as the new customer's id. */
    customerId?: string;
  }): Promise<any> {
    const phoneNumber = this.normalisePhone(order.phone);
    // Email is optional on staff orders: a unique internal placeholder keeps the customer record valid.
    const email =
      (order.email ?? '').trim().toLowerCase() || `${phoneNumber}${UsersService.NO_EMAIL_DOMAIN}`;

    const user = await this.findByEmail(email);

    if (user) {
      const fields: Record<string, any> = { phoneNumber };
      // Direct (staff) orders have no delivery address - do not wipe the saved one.
      if (order.shippingAddress.trim()) fields.customerAddress = order.shippingAddress.trim();
      if (!user.fullName && order.customerName?.trim()) {
        fields.fullName = order.customerName.trim();
      }

      const updated = await this.updateCustomerFields(
        (user._id as any).toString(),
        fields,
      );

      if (!user.customerId) {
        await this.assignOrderCustomerId((user._id as any).toString(), order.customerId);
        return this.serializeCustomer(await this.findById((user._id as any).toString()));
      }

      return this.serializeCustomer(updated);
    }

    const randomPassword = crypto.randomUUID();
    const created = await this.create(
      email,
      randomPassword,
      'user',
      order.customerName.trim(),
      {
        phoneNumber,
        customerAddress: order.shippingAddress.trim(),
        isActive: true,
        ...(order.manual ? { registrationType: 'manual', emailVerified: false } : {}),
      } as any,
    );

    // Every customer gets an id right away (never shown as the long database id).
    await this.assignOrderCustomerId((created._id as any).toString(), order.customerId);

    return null;
  }

  /** Use the lead's client id (CL-001) when it is free, otherwise generate #CUST-xxxx. */
  private async assignOrderCustomerId(userId: string, wanted?: string): Promise<void> {
    const id = String(wanted ?? '').replace(/^#+/, '').trim().toUpperCase();
    if (/^CL-\d+$/.test(id)) {
      const clash = await this.userModel.findOne({ customerId: id }).exec();
      if (!clash) {
        await this.userModel.updateOne({ _id: userId }, { $set: { customerId: id } }).exec();
        return;
      }
    }
    await this.generateAndAssignCustomerId(userId);
  }
}
