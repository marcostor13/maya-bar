import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import { CheckoutService } from '../billing/checkout.service';
import type { CheckoutSession } from '../billing/checkout-session.schema';
import { ConversionsService } from './conversions.service';

/**
 * Ventas de la propia plataforma a Meta Ads (HU111).
 *
 * Maya CRM se vende con anuncios de Click-to-WhatsApp que atiende una empresa
 * de la plataforma (`PLATFORM_SALES_TENANT_ID`), pero el cliente paga en el
 * checkout de mayacrm.site, fuera de esa empresa. Al quedar pagada una compra
 * nueva se reporta `purchase` en la empresa de ventas: `ConversionsService`
 * encuentra el chat del anuncio por el teléfono del comprador.
 */
@Injectable()
export class PlatformSalesService implements OnModuleInit {
  private readonly logger = new Logger(PlatformSalesService.name);
  private readonly salesTenantId?: string;

  constructor(
    private conversions: ConversionsService,
    config: ConfigService,
    // El cobro es global; opcional para las pruebas y los arranques sin él.
    @Optional() private checkout?: CheckoutService,
  ) {
    const id = config.get<string>('PLATFORM_SALES_TENANT_ID')?.trim();
    if (id && Types.ObjectId.isValid(id)) this.salesTenantId = id;
    else if (id)
      this.logger.warn(
        'PLATFORM_SALES_TENANT_ID no es un id válido: las ventas del checkout no se reportan a Meta.',
      );
  }

  onModuleInit(): void {
    this.checkout?.onPaid((s) => this.onPaid(s));
  }

  /**
   * Reporta la compra. Nunca lanza: el cobro y el alta de la cuenta no pueden
   * fallar porque la atribución falle.
   */
  onPaid(session: CheckoutSession): Promise<void> {
    const value = purchaseValue(session);
    // Sin await: la entrega a Meta/Ignia puede tardar y no debe frenar el alta de la cuenta.
    if (this.salesTenantId && value !== null)
      void this.reportSale(session, this.salesTenantId, value);
    return Promise.resolve();
  }

  private async reportSale(
    session: CheckoutSession,
    tenantId: string,
    value: number,
  ): Promise<void> {
    try {
      const doc = await this.conversions.report({
        tenantId,
        event: 'purchase',
        refType: 'checkout',
        refId: session.publicId,
        name: session.buyer?.name,
        phone: session.buyer?.phone,
        email: session.buyer?.email,
        value,
        currency: session.currency,
        notes: `Checkout ${session.plan} ${session.period}`,
      });
      this.logger.log(
        doc
          ? `Venta del checkout ${session.publicId} reportada como compra.`
          : `Venta del checkout ${session.publicId} sin chat de anuncio: no se reporta.`,
      );
    } catch (err) {
      this.logger.error(
        `No se pudo reportar la venta del checkout ${session.publicId}: ${String(err)}`,
      );
    }
  }
}

/**
 * Monto cobrado hoy en una compra nueva de plan, o `null` si la sesión no es
 * una compra nueva (renovación, subida de plan o add-on).
 */
export function purchaseValue(session: CheckoutSession): number | null {
  if ((session.kind ?? 'plan') !== 'plan' || session.renewal) return null;
  const setup = session.setup;
  // Alta mensual (HU98): hoy solo se cobra la implementación.
  if (setup?.first) return round(setup.total);
  const withSetup = setup && !setup.separate ? setup.total : 0;
  return round(session.total + withSetup);
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
