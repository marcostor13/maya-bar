import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import {
  MAX_CONSECUTIVE_FAILURES,
  MAX_SCHEDULES_PER_TENANT,
  ProspectingSchedulesService,
} from './prospecting-schedules.service';

const exec = <T>(value: T) => ({ exec: () => Promise.resolve(value) });
const tenantId = new Types.ObjectId().toString();
const userId = new Types.ObjectId().toString();
const base = {
  name: 'Clínicas Lima',
  services: 'CRM con WhatsApp',
  everyValue: 1,
  everyUnit: 'days' as const,
};

function setup(opts: {
  due?: Record<string, unknown>[];
  busy?: boolean;
  count?: number;
  found?: Record<string, unknown> | null;
  afterFailure?: Record<string, unknown> | null;
  tenant?: Record<string, unknown> | null;
  createError?: Error;
}) {
  const due = [...(opts.due ?? [])];
  const scheduleUpdates: { filter: unknown; update: Record<string, any> }[] =
    [];
  const created: Record<string, unknown>[] = [];
  const searches: Record<string, unknown>[] = [];
  const scheduleModel = {
    countDocuments: jest.fn(() => exec(opts.count ?? 0)),
    create: jest.fn((doc: Record<string, unknown>) => {
      created.push(doc);
      return Promise.resolve({ _id: new Types.ObjectId(), ...doc });
    }),
    findOne: jest.fn(() => exec(opts.found ?? null)),
    findOneAndUpdate: jest.fn(
      (
        filter: Record<string, unknown>,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        _update?: Record<string, unknown>,
      ) => exec('active' in filter ? (due.shift() ?? null) : opts.afterFailure),
    ),
    updateOne: jest.fn((filter: unknown, update: Record<string, any>) => {
      scheduleUpdates.push({ filter, update });
      return exec({});
    }),
    deleteOne: jest.fn(() => exec({ deletedCount: opts.found ? 1 : 0 })),
  };
  const searchModel = {
    exists: jest.fn(() => exec(opts.busy ? { _id: 'x' } : null)),
    create: jest.fn((doc: Record<string, unknown>) => {
      if (opts.createError) return Promise.reject(opts.createError);
      searches.push(doc);
      return Promise.resolve({ _id: new Types.ObjectId(), ...doc });
    }),
    updateMany: jest.fn(() => exec({})),
  };
  const tenantModel = {
    findById: jest.fn(() => ({
      select: () => ({
        lean: () =>
          exec(opts.tenant === undefined ? { isActive: true } : opts.tenant),
      }),
    })),
  };
  const service = new ProspectingSchedulesService(
    scheduleModel as never,
    searchModel as never,
    tenantModel as never,
  );
  return {
    service,
    scheduleModel,
    searchModel,
    scheduleUpdates,
    created,
    searches,
  };
}

function schedule(extra: Record<string, unknown> = {}): Record<string, any> {
  return {
    _id: new Types.ObjectId(),
    tenantId: new Types.ObjectId(tenantId),
    createdBy: new Types.ObjectId(userId),
    name: 'Clínicas Lima',
    services: 'CRM con WhatsApp',
    idealCustomer: '',
    location: 'Lima',
    industries: ['clínicas'],
    channels: ['email'],
    instructions: 'solo con web',
    source: 'osm',
    maxResults: 20,
    intervalMinutes: 60,
    totalCostUsd: 0,
    ...extra,
  };
}

describe('ProspectingSchedulesService (HU108)', () => {
  it('C1: rechaza intervalos menores de 1 hora o mayores de 12 semanas', async () => {
    const { service } = setup({});
    await expect(
      service.create(tenantId, userId, {
        ...base,
        everyValue: 13,
        everyUnit: 'weeks',
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.create(tenantId, userId, {
        ...base,
        everyValue: 0.5,
        everyUnit: 'hours',
      }),
    ).rejects.toThrow(/entre 1 hora y 12 semanas/);
  });

  it('crea la programación activa, con el intervalo en minutos y lista para correr', async () => {
    const { service, created } = setup({});
    await service.create(tenantId, userId, {
      ...base,
      everyValue: 2,
      everyUnit: 'weeks',
      channels: ['email', 'whatsapp'],
      maxCostUsd: 5,
    });
    expect(created[0]).toMatchObject({
      name: 'Clínicas Lima',
      intervalMinutes: 2 * 7 * 24 * 60,
      active: true,
      channels: ['email', 'whatsapp'],
      maxCostUsd: 5,
      source: 'auto',
    });
    expect((created[0].nextRunAt as Date).getTime()).toBeLessThanOrEqual(
      Date.now(),
    );
    expect(String(created[0].tenantId)).toBe(tenantId);
  });

  it('C7: exige nombre y respeta el máximo por empresa', async () => {
    await expect(
      setup({}).service.create(tenantId, userId, { ...base, name: '  ' }),
    ).rejects.toThrow(/nombre/);
    await expect(
      setup({ count: MAX_SCHEDULES_PER_TENANT }).service.create(
        tenantId,
        userId,
        base,
      ),
    ).rejects.toThrow(/hasta 10 programaciones/);
  });

  it('C2: una programación vencida crea su búsqueda y mueve la siguiente ejecución', async () => {
    const s = schedule();
    const { service, searches, scheduleUpdates, scheduleModel } = setup({
      due: [s],
    });
    const now = new Date('2026-12-09T15:00:00Z');
    expect(await service.runDue(now)).toBe(1);

    // Reclamo atómico: solo activas y vencidas.
    expect(scheduleModel.findOneAndUpdate.mock.calls[0][0]).toEqual({
      active: true,
      nextRunAt: { $lte: now },
    });
    expect(searches[0]).toMatchObject({
      scheduleId: s._id,
      tenantId: s.tenantId,
      name: 'Clínicas Lima · 2026-12-09',
      channels: ['email'],
      instructions: 'solo con web',
      source: 'osm',
      status: 'searching',
    });
    const next = scheduleUpdates.find(
      (u) => u.update.$set?.nextRunAt && !u.update.$inc,
    );
    expect(next?.update.$set.nextRunAt).toEqual(
      new Date('2026-12-09T16:00:00Z'),
    );
    const ran = scheduleUpdates.find((u) => u.update.$inc?.runs === 1);
    expect(ran?.update.$set.lastRunAt).toEqual(now);
  });

  it('C3: no lanza otra si la anterior sigue buscando', async () => {
    const { service, searches } = setup({ due: [schedule()], busy: true });
    expect(await service.runDue()).toBe(0);
    expect(searches).toHaveLength(0);
  });

  it('C4: con el tope de gasto alcanzado se pausa y no busca', async () => {
    const { service, searches, scheduleUpdates } = setup({
      due: [schedule({ maxCostUsd: 2, totalCostUsd: 2.01 })],
    });
    expect(await service.runDue()).toBe(0);
    expect(searches).toHaveLength(0);
    expect(scheduleUpdates[0].update.$set).toMatchObject({ active: false });
    expect(scheduleUpdates[0].update.$set.lastError).toMatch(/tope de gasto/);
  });

  it('C5: a la tercera falla seguida queda pausada', async () => {
    const id = new Types.ObjectId();
    const two = setup({ afterFailure: { consecutiveFailures: 2 } });
    await two.service.recordFailure(id, 'sin saldo');
    expect(two.scheduleUpdates).toHaveLength(0);

    const three = setup({
      afterFailure: { consecutiveFailures: MAX_CONSECUTIVE_FAILURES },
    });
    await three.service.recordFailure(id, 'sin saldo');
    expect(three.scheduleUpdates[0].update.$set).toMatchObject({
      active: false,
    });
    expect(three.scheduleUpdates[0].update.$set.lastError).toMatch(
      /3 fallas seguidas: sin saldo/,
    );
  });

  it('C6: al terminar bien suma encontrados y costo y reinicia las fallas', async () => {
    const id = new Types.ObjectId();
    const { service, scheduleUpdates } = setup({});
    await service.recordSuccess(id, 7);
    await service.addCost(id, 0.12);
    await service.addCost(id, 0);
    expect(scheduleUpdates).toHaveLength(3);
    expect(scheduleUpdates[0].update).toMatchObject({
      $inc: { totalFound: 7 },
      $set: { consecutiveFailures: 0, consecutiveEmpty: 0 },
    });
    expect(scheduleUpdates[1].update).toEqual({ $inc: { totalCostUsd: 0.12 } });
    // Tras sumar, pausa al instante si ya alcanzó el tope.
    expect(scheduleUpdates[2].filter).toMatchObject({
      active: true,
      $expr: { $gte: ['$totalCostUsd', '$maxCostUsd'] },
    });
    expect(scheduleUpdates[2].update.$set.active).toBe(false);
  });

  it('una ejecución sin empresas nuevas cuenta, y a la tercera seguida pausa', async () => {
    const id = new Types.ObjectId();
    const { service, scheduleUpdates } = setup({});
    await service.recordSuccess(id, 0);
    expect(scheduleUpdates[0].update.$inc).toEqual({ consecutiveEmpty: 1 });
    expect(scheduleUpdates[1].filter).toMatchObject({
      active: true,
      consecutiveEmpty: { $gte: 3 },
    });
    expect(scheduleUpdates[1].update.$set.lastError).toMatch(
      /sin empresas nuevas/,
    );
  });

  it('no lanza para una empresa suspendida, pero sí mueve la siguiente ejecución', async () => {
    const { service, searches, scheduleUpdates } = setup({
      due: [schedule()],
      tenant: { isActive: false },
    });
    expect(await service.runDue(new Date('2026-12-09T15:00:00Z'))).toBe(0);
    expect(searches).toHaveLength(0);
    expect(scheduleUpdates.some((u) => u.update.$set?.nextRunAt)).toBe(true);
  });

  it('si no se puede lanzar cuenta como falla; dos lanzamientos a la vez no duplican', async () => {
    const failing = setup({
      due: [schedule()],
      createError: new Error('mongo caído'),
      afterFailure: { consecutiveFailures: 1 },
    });
    expect(await failing.service.runDue()).toBe(0);
    expect(
      failing.scheduleModel.findOneAndUpdate.mock.calls[1][1],
    ).toMatchObject({ $inc: { consecutiveFailures: 1 } });

    const dup = setup({
      due: [schedule()],
      createError: Object.assign(new Error('duplicada'), { code: 11000 }),
    });
    expect(await dup.service.runDue()).toBe(0);
    expect(dup.scheduleModel.findOneAndUpdate).toHaveBeenCalledTimes(2);
  });

  it('"ejecutar ahora" respeta el tope de gasto', async () => {
    const { service, searches } = setup({
      found: schedule({ totalCostUsd: 5, maxCostUsd: 5 }),
    });
    await expect(
      service.runNow(new Types.ObjectId().toString(), tenantId),
    ).rejects.toThrow(/tope de gasto/);
    expect(searches).toHaveLength(0);
  });

  it('C8: "ejecutar ahora" crea la búsqueda; si hay una en curso avisa', async () => {
    const ok = setup({ found: schedule() });
    const search = await ok.service.runNow(
      new Types.ObjectId().toString(),
      tenantId,
    );
    expect(search).toBeTruthy();
    expect(ok.searches).toHaveLength(1);
    // Filtra por la empresa del token.
    expect(
      String((ok.scheduleModel.findOne.mock.calls[0] as any[])[0].tenantId),
    ).toBe(tenantId);

    await expect(
      setup({ found: schedule(), busy: true }).service.runNow(
        new Types.ObjectId().toString(),
        tenantId,
      ),
    ).rejects.toThrow(/todavía está buscando/);
    await expect(
      setup({ found: null }).service.runNow(
        new Types.ObjectId().toString(),
        tenantId,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('al reanudar olvida el motivo de la pausa y no acumula atrasos', async () => {
    const doc: Record<string, any> = {
      ...schedule({
        active: false,
        lastError: 'Pausada',
        consecutiveFailures: 3,
        nextRunAt: new Date('2020-01-01'),
        everyValue: 1,
        everyUnit: 'hours',
      }),
      save: jest.fn(function (this: unknown) {
        return Promise.resolve(this);
      }),
    };
    const { service } = setup({ found: doc });
    await service.update(String(doc._id), tenantId, { active: true });
    expect(doc.active).toBe(true);
    expect(doc.lastError).toBeUndefined();
    expect(doc.consecutiveFailures).toBe(0);
    expect((doc.nextRunAt as Date).getTime()).toBeGreaterThan(
      Date.now() - 5000,
    );
    expect(doc.save).toHaveBeenCalled();
  });

  it('borrar conserva las búsquedas y les quita la programación', async () => {
    const { service, searchModel } = setup({ found: schedule() });
    await service.remove(new Types.ObjectId().toString(), tenantId);
    expect(searchModel.updateMany).toHaveBeenCalled();
    await expect(
      setup({ found: null }).service.remove(
        new Types.ObjectId().toString(),
        tenantId,
      ),
    ).rejects.toThrow(NotFoundException);
  });
});
