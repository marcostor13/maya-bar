import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Audit } from '../audit/audit.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  ADMIN_ONLY,
  assertRole,
  type AuthReq,
  CRM_ROLES,
  MANAGE_ROLES,
} from '../auth/permissions';
import { ContactCareService } from '../customers/contact-care.service';
import { ModuleGuard } from '../roles/module.guard';
import { WooConnectionService } from './woo-connection.service';

export class ConnectStoreDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  storeUrl: string;
}

export class ConnectStoreManualDto extends ConnectStoreDto {
  @IsString()
  @MaxLength(100)
  consumerKey: string;

  @IsString()
  @MaxLength(100)
  consumerSecret: string;
}

/** Lo que envía WooCommerce al aprobar (class-wc-auth.php). */
interface WooKeys {
  user_id?: unknown;
  consumer_key?: unknown;
  consumer_secret?: unknown;
}

/** Tienda WooCommerce de la empresa (HU134). */
@Controller('store')
@UseGuards(JwtAuthGuard)
export class StoreController {
  constructor(private woo: WooConnectionService) {}

  @Get('enabled')
  enabled(@Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    return this.woo.enabled(req.user.tenantId);
  }

  @Get('status')
  status(@Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    return this.woo.status(req.user.tenantId);
  }

  @Post('connect')
  @HttpCode(200)
  async connect(@Body() dto: ConnectStoreDto, @Request() req: AuthReq) {
    assertRole(req.user.role, ADMIN_ONLY);
    return {
      url: await this.woo.authorizeUrl(
        req.user.tenantId,
        req.user.userId,
        dto.storeUrl,
      ),
    };
  }

  @Audit({
    action: 'store.connected',
    resource: 'woocommerce',
    bodyFields: ['storeUrl'],
  })
  @Post('connect-manual')
  @HttpCode(200)
  async connectManual(
    @Body() dto: ConnectStoreManualDto,
    @Request() req: AuthReq,
  ) {
    assertRole(req.user.role, ADMIN_ONLY);
    await this.woo.connectManual(req.user.tenantId, req.user.userId, dto);
    return { connected: true };
  }

  @Audit({ action: 'store.disconnected', resource: 'woocommerce' })
  @Delete()
  async disconnect(@Request() req: AuthReq) {
    assertRole(req.user.role, ADMIN_ONLY);
    await this.woo.disconnect(req.user.tenantId);
    return { connected: false };
  }

  @Post('sync')
  @HttpCode(202)
  async sync(@Request() req: AuthReq) {
    assertRole(req.user.role, MANAGE_ROLES);
    await this.woo.syncCatalog(req.user.tenantId);
    return { started: true };
  }
}

/** WooCommerce entrega las claves de servidor a servidor: autoriza el código. */
@Controller('public/store')
export class StoreCallbackController {
  constructor(private woo: WooConnectionService) {}

  // WooCommerce solo da por buena una respuesta 200.
  @Post('woocommerce/callback')
  @HttpCode(200)
  async callback(@Body() body: WooKeys) {
    const text = (v: unknown) => (typeof v === 'string' ? v : '');
    await this.woo.complete(
      text(body?.user_id),
      text(body?.consumer_key),
      text(body?.consumer_secret),
    );
    return { ok: true };
  }
}

@Controller('customers')
@UseGuards(JwtAuthGuard, ModuleGuard('customers'))
export class StoreOrdersController {
  constructor(
    private woo: WooConnectionService,
    private care: ContactCareService,
  ) {}

  // Son datos de compra: queda anotado quién los consultó.
  @Audit({ action: 'store.orders_viewed', resource: 'customer' })
  @Get(':id/store-orders')
  async orders(@Param('id') id: string, @Request() req: AuthReq) {
    assertRole(req.user.role, CRM_ROLES);
    const { tenantId, userId, role } = req.user;
    const customer = await this.care.accessible(id, tenantId, userId, role);
    return this.woo.ordersOf(tenantId, {
      phone: customer.phone,
      email: customer.email,
    });
  }
}
