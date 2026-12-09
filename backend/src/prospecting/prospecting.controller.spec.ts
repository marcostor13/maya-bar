import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesService } from '../roles/roles.service';
import { ProspectingController } from './prospecting.controller';
import { ProspectingService } from './prospecting.service';
import { ProspectingSchedulesService } from './prospecting-schedules.service';
import { ProspectingWorker } from './prospecting-worker.service';

describe('ProspectingController (HTTP)', () => {
  let app: INestApplication<App>;
  let role = 'TENANT_ADMIN';
  let modules = ['leads'];
  const service = {
    createSearch: jest.fn((_t: string, _u: string, dto: unknown) => dto),
    queueResearch: jest.fn(() => ({ queued: 1 })),
    geocode: jest.fn(() => []),
    listProspects: jest.fn(() => []),
    findProspect: jest.fn(() => ({ _id: 'p' })),
    removeSearch: jest.fn(() => ({ ok: true })),
    updateProspect: jest.fn((_id: string, _t: string, dto: unknown) => dto),
    toLead: jest.fn(() => ({ leadId: 'l' })),
  };

  const schedules = {
    list: jest.fn(() => []),
    create: jest.fn((_t: string, _u: string, dto: unknown) => dto),
    update: jest.fn((_id: string, _t: string, dto: unknown) => dto),
    runNow: jest.fn(() => ({ _id: 's1' })),
    remove: jest.fn(() => ({ deleted: true })),
  };
  const worker = { kick: jest.fn(() => Promise.resolve()) };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      controllers: [ProspectingController],
      providers: [
        { provide: ProspectingService, useValue: service },
        { provide: ProspectingSchedulesService, useValue: schedules },
        { provide: ProspectingWorker, useValue: worker },
        {
          provide: RolesService,
          useValue: {
            accessFor: () => Promise.resolve({ modules, actions: {} }),
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest<{ user: unknown }>().user = {
            userId: 'u1',
            tenantId: 't1',
            role,
            email: 'a@b.c',
            localIds: [],
          };
          return true;
        },
      })
      .compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    role = 'TENANT_ADMIN';
    modules = ['leads'];
  });

  it('crea una búsqueda validando y limpiando el cuerpo', async () => {
    await request(app.getHttpServer())
      .post('/prospecting/searches')
      .send({ services: 'Webs', maxResults: 20, hack: true })
      .expect(201);
    expect(service.createSearch).toHaveBeenCalledWith('t1', 'u1', {
      services: 'Webs',
      maxResults: 20,
    });
  });

  it('rechaza búsquedas sin servicios o con demasiados resultados', async () => {
    await request(app.getHttpServer())
      .post('/prospecting/searches')
      .send({ services: '' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/prospecting/searches')
      .send({ services: 'x', maxResults: 500 })
      .expect(400);
    expect(service.createSearch).not.toHaveBeenCalled();
  });

  it('enruta la investigación masiva sin confundirla con un id', async () => {
    await request(app.getHttpServer())
      .post('/prospecting/prospects/research')
      .send({ ids: ['a', 'b'] })
      .expect(201, { queued: 1 });
    expect(service.queueResearch).toHaveBeenCalledWith(['a', 'b'], 't1');
    await request(app.getHttpServer())
      .post('/prospecting/prospects/research')
      .send({ ids: [] })
      .expect(400);
  });

  it('valida el estado del prospecto', async () => {
    await request(app.getHttpServer())
      .patch('/prospecting/prospects/p1')
      .send({ status: 'raro' })
      .expect(400);
    await request(app.getHttpServer())
      .patch('/prospecting/prospects/p1')
      .send({ status: 'contacted' })
      .expect(200);
  });

  // La etapa es del embudo del tenant: aquí solo se exige texto; que exista lo
  // comprueba LeadsService.create.
  it('valida la etapa del seguimiento', async () => {
    await request(app.getHttpServer())
      .post('/prospecting/prospects/p1/lead')
      .send({ stage: 123 })
      .expect(400);
    await request(app.getHttpServer())
      .post('/prospecting/prospects/p1/lead')
      .send({ stage: 'contacted', value: 100, personIndex: 0 })
      .expect(201);
  });

  it('exige el módulo de seguimiento', async () => {
    modules = ['customers'];
    await request(app.getHttpServer())
      .get('/prospecting/prospects/p1')
      .expect(403);
  });

  it('solo gerencia elimina búsquedas', async () => {
    role = 'MARKETING';
    await request(app.getHttpServer())
      .delete('/prospecting/searches/s1')
      .expect(403);
    role = 'MANAGER';
    await request(app.getHttpServer())
      .delete('/prospecting/searches/s1')
      .expect(200);
  });

  describe('canales, zona y programaciones (HU106, HU108)', () => {
    const schedule = {
      name: 'Clínicas',
      services: 'CRM',
      everyValue: 1,
      everyUnit: 'days',
    };

    it('acepta canales, fuente, zona e indicaciones en la búsqueda', async () => {
      await request(app.getHttpServer())
        .post('/prospecting/searches')
        .send({
          services: 'Webs',
          channels: ['email', 'instagram'],
          source: 'osm',
          instructions: 'solo con web',
          geo: { lat: -12.1, lng: -77, radiusKm: 5, label: 'Lima', x: 1 },
        })
        .expect(201);
      expect(service.createSearch).toHaveBeenCalledWith('t1', 'u1', {
        services: 'Webs',
        channels: ['email', 'instagram'],
        source: 'osm',
        instructions: 'solo con web',
        geo: { lat: -12.1, lng: -77, radiusKm: 5, label: 'Lima' },
      });
    });

    it('rechaza canales, fuentes o zonas inválidas', async () => {
      for (const body of [
        { services: 'x', channels: ['fax'] },
        { services: 'x', source: 'bing' },
        { services: 'x', geo: { lat: 200, lng: 0, radiusKm: 5 } },
        { services: 'x', geo: { lat: 0, lng: 0, radiusKm: 500 } },
      ])
        await request(app.getHttpServer())
          .post('/prospecting/searches')
          .send(body)
          .expect(400);
      expect(service.createSearch).not.toHaveBeenCalled();
    });

    it('geocodifica y filtra prospectos por canal', async () => {
      await request(app.getHttpServer())
        .get('/prospecting/geocode?q=Miraflores')
        .expect(200);
      expect(service.geocode).toHaveBeenCalledWith('Miraflores');
      await request(app.getHttpServer())
        .get('/prospecting/prospects?channel=email')
        .expect(200);
      expect(service.listProspects).toHaveBeenCalledWith('t1', {
        status: undefined,
        q: undefined,
        searchId: undefined,
        channel: 'email',
      });
    });

    it('C7: gestión crea, edita, ejecuta y borra programaciones', async () => {
      await request(app.getHttpServer())
        .post('/prospecting/schedules')
        .send({ ...schedule, maxCostUsd: 3, hack: 1 })
        .expect(201);
      expect(schedules.create).toHaveBeenCalledWith('t1', 'u1', {
        ...schedule,
        maxCostUsd: 3,
      });
      expect(worker.kick).toHaveBeenCalled();
      await request(app.getHttpServer())
        .patch('/prospecting/schedules/s1')
        .send({ active: false })
        .expect(200);
      expect(schedules.update).toHaveBeenCalledWith('s1', 't1', {
        active: false,
      });
      await request(app.getHttpServer())
        .post('/prospecting/schedules/s1/run')
        .expect(201);
      expect(schedules.runNow).toHaveBeenCalledWith('s1', 't1');
      await request(app.getHttpServer())
        .delete('/prospecting/schedules/s1')
        .expect(200);
      expect(schedules.remove).toHaveBeenCalledWith('s1', 't1');
    });

    it('rechaza programaciones con intervalo o unidad inválidos', async () => {
      await request(app.getHttpServer())
        .post('/prospecting/schedules')
        .send({ ...schedule, everyUnit: 'minutes' })
        .expect(400);
      await request(app.getHttpServer())
        .post('/prospecting/schedules')
        .send({ ...schedule, everyValue: 0 })
        .expect(400);
      expect(schedules.create).not.toHaveBeenCalled();
    });

    it('C7: un vendedor ve las programaciones pero no las crea ni las ejecuta', async () => {
      role = 'MARKETING';
      await request(app.getHttpServer())
        .get('/prospecting/schedules')
        .expect(200);
      await request(app.getHttpServer())
        .post('/prospecting/schedules')
        .send(schedule)
        .expect(403);
      await request(app.getHttpServer())
        .post('/prospecting/schedules/s1/run')
        .expect(403);
      await request(app.getHttpServer())
        .delete('/prospecting/schedules/s1')
        .expect(403);
      expect(schedules.create).not.toHaveBeenCalled();
      expect(schedules.runNow).not.toHaveBeenCalled();
    });
  });
});
