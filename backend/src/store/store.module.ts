import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AiAgent, AiAgentSchema } from '../ai-agents/ai-agent.schema';
import { WooStoreService } from '../ai-agents/store/woo-store.service';
import {
  StoreCatalog,
  StoreCatalogSchema,
  StoreProductDoc,
  StoreProductSchema,
} from './store-catalog.schema';
import { CustomersModule } from '../customers/customers.module';
import { StoreCatalogService } from './store-catalog.service';
import {
  StoreCallbackController,
  StoreController,
  StoreOrdersController,
} from './store.controller';
import { Tenant, TenantSchema } from '../tenants/tenant.schema';
import { WooConnection, WooConnectionSchema } from './woo-connection.schema';
import { WooConnectionService } from './woo-connection.service';

/** Tienda online: copia del catálogo (HU133) y conexión con WooCommerce (HU134). */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: StoreProductDoc.name, schema: StoreProductSchema },
      { name: StoreCatalog.name, schema: StoreCatalogSchema },
      { name: WooConnection.name, schema: WooConnectionSchema },
      { name: AiAgent.name, schema: AiAgentSchema },
      { name: Tenant.name, schema: TenantSchema },
    ]),
    CustomersModule,
  ],
  controllers: [
    StoreController,
    StoreCallbackController,
    StoreOrdersController,
  ],
  // Una sola instancia: el límite de consultas simultáneas es por tienda.
  providers: [WooStoreService, StoreCatalogService, WooConnectionService],
  exports: [WooStoreService, StoreCatalogService, WooConnectionService],
})
export class StoreModule {}
