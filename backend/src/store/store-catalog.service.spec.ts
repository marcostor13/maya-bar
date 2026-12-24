import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { type Connection, type Model } from 'mongoose';
import type {
  StoreProductFull,
  WooStoreService,
} from '../ai-agents/store/woo-store.service';
import {
  StoreCatalog,
  StoreCatalogSchema,
  StoreProductDoc,
  StoreProductSchema,
} from './store-catalog.schema';
import { slugOf } from './product-search';
import { StoreCatalogService } from './store-catalog.service';

// Sin DNS en la prueba: `interna.pe` es la que resuelve a la red privada.
let mockDnsDown = false;
jest.mock('../shared/network', () => ({
  assertPublicHost: (host: string) =>
    host === 'interna.pe' || mockDnsDown
      ? Promise.reject(new Error('La dirección no es pública'))
      : Promise.resolve(),
}));
const BASE = 'https://tienda.pe';
const product = (
  id: number,
  nombre: string,
  precio = 10,
): StoreProductFull => ({
  id,
  nombre,
  precio: `S/ ${precio}.00`,
  precio_regular: null,
  disponible: true,
  stock_bajo: null,
  requiere_receta: false,
  link: `${BASE}/product/p-${id}/`,
  tiene_foto: false,
  precioNum: precio,
  moneda: 'S/',
});
const OFF = product(1, 'OFF! Extra Duración Repelente de insectos', 46);
const FULL_PAGE = Array.from({ length: 100 }, (_, i) =>
  product(i + 100, `Genérico${i} 500mg`),
);

describe('StoreCatalogService (HU133)', () => {
  jest.setTimeout(60_000);
  let mongo: MongoMemoryServer;
  let conn: Connection;
  let products: Model<StoreProductDoc>;
  let catalogs: Model<StoreCatalog>;
  let service: StoreCatalogService;
  const woo = {
    search: jest.fn(),
    byIds: jest.fn(),
    bySlug: jest.fn(),
    page: jest.fn(),
  };
  const agents = { distinct: jest.fn() };
  const build = () =>
    new StoreCatalogService(
      products,
      catalogs,
      agents as never,
      woo as unknown as WooStoreService,
    );

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    conn = await mongoose.createConnection(mongo.getUri()).asPromise();
    products = conn.model(StoreProductDoc.name, StoreProductSchema);
    catalogs = conn.model(StoreCatalog.name, StoreCatalogSchema);
    await Promise.all([products.init(), catalogs.init()]);
  });
  afterAll(async () => {
    await conn?.close();
    await mongo?.stop();
  });
  beforeEach(async () => {
    jest.resetAllMocks();
    mockDnsDown = false;
    await Promise.all([products.deleteMany({}), catalogs.deleteMany({})]);
    service = build();
    woo.page.mockImplementation((_b: string, page: number) =>
      Promise.resolve(page === 1 ? FULL_PAGE : [OFF]),
    );
    woo.search.mockResolvedValue([]);
  });

  it('C1, C2: con copia encuentra por palabras y manda el precio en vivo', async () => {
    expect(await service.sync(BASE, 0)).toBe(true);
    expect(await service.status(BASE)).toMatchObject({
      count: 101,
      lastError: null,
      syncing: false,
    });
    woo.byIds.mockResolvedValue([{ ...OFF, precio: 'S/ 39.00' }]);
    const r = await service.search(BASE, 'repelentes off');
    expect(woo.byIds).toHaveBeenCalledTimes(1);
    expect(woo.byIds).toHaveBeenCalledWith(BASE, [1]);
    expect(r).toEqual([
      expect.objectContaining({
        id: 1,
        precio: 'S/ 39.00',
        coincidencia: 'exacta',
      }),
    ]);
    expect(woo.search).not.toHaveBeenCalled();
  });

  it('conserva «requiere receta» de la ficha: la consulta en vivo no la trae', async () => {
    woo.page.mockImplementation((_b: string, page: number) =>
      Promise.resolve(page === 1 ? [{ ...OFF, requiere_receta: true }] : []),
    );
    await service.sync(BASE, 0);
    woo.byIds.mockResolvedValue([OFF]);
    const [p] = await service.search(BASE, 'repelente');
    expect(p.requiere_receta).toBe(true);
  });

  it('C3: si la tienda no responde devuelve la copia sin confirmar el precio', async () => {
    await service.sync(BASE, 0);
    woo.byIds.mockRejectedValue(new Error('web_no_responde'));
    const [p] = await service.search(BASE, 'repelente');
    expect(p).toMatchObject({ id: 1, precio_confirmado: false });
  });

  it('C3: si falla el DNS también responde con la copia', async () => {
    await service.sync(BASE, 0);
    mockDnsDown = true;
    const [p] = await service.search(BASE, 'repelente');
    expect(p).toMatchObject({ id: 1, precio_confirmado: false });
    expect(await service.byUrl(BASE, `${BASE}/product/p-1/`)).toMatchObject({
      id: 1,
      precio_confirmado: false,
    });
    expect(woo.byIds).not.toHaveBeenCalled();
  });

  it('un producto despublicado no se ofrece', async () => {
    await service.sync(BASE, 0);
    woo.byIds.mockResolvedValue([]);
    expect(await service.search(BASE, 'repelente')).toEqual([]);
  });

  it('C4: sin coincidencias pregunta en vivo y no ofrece productos ajenos', async () => {
    await service.sync(BASE, 0);
    expect(await service.search(BASE, 'Pitaceal')).toEqual([]);
    expect(woo.search).toHaveBeenCalledWith(BASE, 'Pitaceal');
    expect(woo.byIds).not.toHaveBeenCalled();
  });

  it('C5: reconoce el producto por su enlace, con copia y sin ella', async () => {
    woo.bySlug.mockResolvedValue(OFF);
    expect((await service.byUrl(BASE, `${BASE}/product/p-1/`))?.id).toBe(1);
    expect(woo.bySlug).toHaveBeenCalledWith(BASE, 'p-1');
    await service.sync(BASE, 0);
    woo.byIds.mockResolvedValue([OFF]);
    expect((await service.byUrl(BASE, `${BASE}/product/p-1/?x=1`))?.id).toBe(1);
    expect(woo.bySlug).toHaveBeenCalledTimes(1);
  });

  it('C7: una lectura que falla a medias conserva la copia y anota el error', async () => {
    await service.sync(BASE, 0);
    woo.page.mockImplementation((_b: string, page: number) =>
      page === 1
        ? Promise.resolve(FULL_PAGE)
        : Promise.reject(new Error('web_no_responde')),
    );
    expect(await service.sync(BASE, 0)).toBe(false);
    expect(await products.countDocuments({ base: BASE })).toBe(101);
    const s = await service.status(BASE);
    expect(s.count).toBe(101);
    expect(s.syncing).toBe(false);
    expect(s.lastError).toContain('no respondió');
  });

  it('una lectura completa borra lo que ya no está publicado', async () => {
    await service.sync(BASE, 0);
    woo.page.mockResolvedValue([OFF]);
    await service.sync(BASE, 0);
    expect(await products.countDocuments({ base: BASE })).toBe(1);
  });

  it('termina aunque la tienda repita siempre la misma página', async () => {
    woo.page.mockResolvedValue(FULL_PAGE);
    expect(await service.sync(BASE, 0)).toBe(true);
    expect(woo.page).toHaveBeenCalledTimes(2);
  });

  it('una página corta a mitad del catálogo no lo da por terminado', async () => {
    woo.page.mockImplementation((_b: string, page: number) =>
      Promise.resolve([FULL_PAGE.slice(0, 99), [OFF], []][page - 1]),
    );
    await service.sync(BASE, 0);
    expect((await service.status(BASE)).count).toBe(100);
  });

  it('C5: si la tienda ignora el filtro no toma un producto cualquiera', async () => {
    woo.bySlug.mockResolvedValue(OFF);
    expect(await service.byUrl(BASE, `${BASE}/product/otro/`)).toBeUndefined();
  });

  it('no hay dos lecturas a la vez de la misma tienda', async () => {
    const r = await Promise.all([service.sync(BASE, 0), build().sync(BASE, 0)]);
    expect(r.sort()).toEqual([false, true]);
  });

  it('C9: una tienda en la red interna no se consulta', async () => {
    const inner = 'https://interna.pe';
    await expect(service.search(inner, 'x')).rejects.toThrow();
    await expect(service.byUrl(inner, `${inner}/product/x/`)).rejects.toThrow();
    expect(await service.sync(inner, 0)).toBe(false);
    expect(woo.search).not.toHaveBeenCalled();
    expect(woo.page).not.toHaveBeenCalled();
    expect(woo.bySlug).not.toHaveBeenCalled();
  });

  it('C10: sin copia y sin frase exacta prueba con la palabra más distintiva', async () => {
    const bg = jest
      .spyOn(service, 'syncInBackground')
      .mockImplementation(() => undefined);
    woo.search.mockImplementation((_b: string, q: string) =>
      Promise.resolve(q === 'repelente' ? [OFF] : []),
    );
    const r = await service.search(BASE, 'OFF repelentes');
    expect(r[0]).toMatchObject({ id: 1, coincidencia: 'exacta' });
    await new Promise((d) => setTimeout(d, 50));
    expect(bg).toHaveBeenCalledTimes(1);
    // Si la lectura acaba de fallar, no se reintenta con cada mensaje.
    await catalogs.create({ base: BASE, attemptedAt: new Date() });
    await service.search(BASE, 'OFF repelentes');
    await new Promise((d) => setTimeout(d, 50));
    expect(bg).toHaveBeenCalledTimes(1);
  });

  it('C7: el cron renueva solo las copias vencidas', async () => {
    agents.distinct.mockReturnValue({
      exec: () => Promise.resolve([BASE, '']),
    });
    const sync = jest.spyOn(service, 'sync').mockResolvedValue(true);
    await service.refreshDue();
    expect(sync).toHaveBeenCalledTimes(1);
    const old = new Date(Date.now() - 7 * 3600_000);
    await catalogs.create({ base: BASE, syncedAt: new Date() });
    await service.refreshDue();
    expect(sync).toHaveBeenCalledTimes(1);
    await catalogs.updateOne(
      { base: BASE },
      { $set: { syncedAt: old, attemptedAt: old } },
    );
    await service.refreshDue();
    expect(sync).toHaveBeenCalledTimes(2);
  });

  it('HU137 C9: lo nuevo y lo cambiado entra sin releer todo', async () => {
    await service.sync(BASE, 0);
    woo.page.mockClear();
    // Sin foto: Mongo lo guarda como null y no debe contar como cambio.
    const nuevo = { ...product(900, 'Abreva crema'), foto: undefined };
    woo.page.mockResolvedValue([nuevo, OFF]);
    woo.byIds.mockResolvedValue([nuevo]);
    expect(await service.syncRecent(BASE)).toBe(1);
    expect(woo.page).toHaveBeenCalledTimes(1);
    expect(woo.page).toHaveBeenCalledWith(BASE, 1, 100, 'modified');
    // Otra instancia, sin nada en memoria, ya lo encuentra.
    const r = await build().search(BASE, 'abreva');
    expect(r[0]).toMatchObject({ id: 900, coincidencia: 'exacta' });
    expect(await service.syncRecent(BASE)).toBe(0);
  });

  it('HU137: no repite la consulta en vivo del mismo producto por 2 minutos', async () => {
    await service.sync(BASE, 0);
    woo.byIds.mockResolvedValue([OFF]);
    await service.search(BASE, 'repelente');
    await service.search(BASE, 'repelente off');
    expect(woo.byIds).toHaveBeenCalledTimes(1);
    const later = Date.now() + 3 * 60_000;
    const now = jest.spyOn(Date, 'now').mockReturnValue(later);
    await service.search(BASE, 'repelente');
    now.mockRestore();
    expect(woo.byIds).toHaveBeenCalledTimes(2);
  });

  it('slugOf saca el producto del enlace y acepta los de la raíz', () => {
    expect(slugOf(`${BASE}/product/Off-Extra/?a=1`)).toBe('off-extra');
    expect(slugOf(`${BASE}/dolopak/`)).toBe('dolopak');
    expect(slugOf('no es url')).toBeUndefined();
  });
});
