import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { Tenant } from '../tenants/tenant.schema';
import { Customer } from '../customers/customer.schema';
import { ContactActivity } from '../customers/contact-activity.schema';
import { Lead } from '../leads/lead.schema';
import { ConversationTrashService } from '../conversations/conversation-trash.service';
import { PushService } from '../push/push.service';
import { MailService } from '../mail/mail.service';
import { DataDeletionRequest } from './data-deletion-request.schema';
import { LegalPagesService, newTrackingCode } from './legal-pages.service';

const chain = (value: unknown) => {
  const q = {
    select: jest.fn(() => q),
    sort: jest.fn(() => q),
    limit: jest.fn(() => q),
    lean: jest.fn(() => q),
    exec: jest.fn(() => Promise.resolve(value)),
  };
  return q;
};

const TENANT_ID = new Types.ObjectId();
const PROFILE = {
  legalName: 'Bodega Sol SAC',
  ruc: '20123456789',
  address: 'Av. Lima 123',
  privacyEmail: 'privacidad@sol.pe',
  retentionMonths: 24,
  enabled: true,
  updatedAt: new Date('2026-12-01'),
};

describe('LegalPagesService (HU105)', () => {
  let service: LegalPagesService;
  const tenantModel = {
    findOne: jest.fn(),
    findById: jest.fn(),
    updateOne: jest.fn(),
  };
  const requestModel = {
    create: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
  };
  const customerModel = { find: jest.fn(), deleteMany: jest.fn() };
  const activityModel = { deleteMany: jest.fn() };
  const leadModel = { deleteMany: jest.fn() };
  const trash = { purgeContacts: jest.fn() };
  const push = { sendToTenant: jest.fn() };
  const mail = { sendHtml: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    push.sendToTenant.mockResolvedValue(0);
    mail.sendHtml.mockResolvedValue('mock');
    const mod = await Test.createTestingModule({
      providers: [
        LegalPagesService,
        { provide: getModelToken(Tenant.name), useValue: tenantModel },
        {
          provide: getModelToken(DataDeletionRequest.name),
          useValue: requestModel,
        },
        { provide: getModelToken(Customer.name), useValue: customerModel },
        {
          provide: getModelToken(ContactActivity.name),
          useValue: activityModel,
        },
        { provide: getModelToken(Lead.name), useValue: leadModel },
        { provide: ConversationTrashService, useValue: trash },
        { provide: PushService, useValue: push },
        { provide: MailService, useValue: mail },
        {
          provide: ConfigService,
          useValue: { get: () => 'https://mayacrm.site' },
        },
      ],
    }).compile();
    service = mod.get(LegalPagesService);
  });

  describe('publicProfile', () => {
    it('devuelve solo los campos públicos de una empresa publicada', async () => {
      tenantModel.findOne.mockReturnValue(
        chain({
          _id: TENANT_ID,
          slug: 'sol',
          name: 'Sol',
          isActive: true,
          legalProfile: PROFILE,
        }),
      );
      const p = await service.publicProfile('sol');
      expect(p).toEqual({
        slug: 'sol',
        name: 'Sol',
        legalName: 'Bodega Sol SAC',
        ruc: '20123456789',
        address: 'Av. Lima 123',
        privacyEmail: 'privacidad@sol.pe',
        retentionMonths: 24,
        updatedAt: PROFILE.updatedAt,
      });
      expect(p).not.toHaveProperty('_id');
    });

    it.each([
      ['inexistente', null],
      [
        'suspendida',
        { _id: TENANT_ID, slug: 's', isActive: false, legalProfile: PROFILE },
      ],
      [
        'sin publicar',
        {
          _id: TENANT_ID,
          slug: 's',
          isActive: true,
          legalProfile: { ...PROFILE, enabled: false },
        },
      ],
      ['sin ficha', { _id: TENANT_ID, slug: 's', isActive: true }],
    ])('da 404 si la empresa está %s', async (_label, doc) => {
      tenantModel.findOne.mockReturnValue(chain(doc));
      await expect(service.publicProfile('s')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('updateMine', () => {
    it('no publica sin aceptar el texto', async () => {
      tenantModel.findById.mockReturnValue(chain({ legalProfile: undefined }));
      await expect(
        service.updateMine(String(TENANT_ID), {
          ...PROFILE,
          enabled: true,
          accepted: false,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(tenantModel.updateOne).not.toHaveBeenCalled();
    });

    it('guarda la ficha publicada con la fecha de aceptación', async () => {
      tenantModel.findById.mockReturnValue(
        chain({
          slug: 'sol',
          name: 'Sol',
          email: 'a@sol.pe',
          legalProfile: undefined,
        }),
      );
      tenantModel.updateOne.mockReturnValue(chain({}));
      const res = await service.updateMine(String(TENANT_ID), {
        ...PROFILE,
        privacyEmail: 'PRIVACIDAD@sol.pe',
        enabled: true,
        accepted: true,
      });
      const set = tenantModel.updateOne.mock.calls[0][1].$set.legalProfile;
      expect(set.privacyEmail).toBe('privacidad@sol.pe');
      expect(set.acceptedAt).toBeInstanceOf(Date);
      expect(res.urls.privacy).toBe('https://mayacrm.site/l/sol/privacidad');
    });
  });

  describe('createRequest', () => {
    beforeEach(() => {
      tenantModel.findOne.mockReturnValue(
        chain({
          _id: TENANT_ID,
          slug: 'sol',
          name: 'Sol',
          isActive: true,
          legalProfile: PROFILE,
        }),
      );
    });

    it('exige teléfono o correo', async () => {
      await expect(service.createRequest('sol', {})).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(requestModel.create).not.toHaveBeenCalled();
    });

    it('rechaza un teléfono que no se puede normalizar', async () => {
      await expect(
        service.createRequest('sol', { phone: '12' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('crea la solicitud con el teléfono normalizado y avisa a la empresa sin datos del solicitante', async () => {
      requestModel.create.mockImplementation((d: Record<string, unknown>) =>
        Promise.resolve({ ...d }),
      );
      const res = await service.createRequest('sol', { phone: '999 888 777' });
      const data = requestModel.create.mock.calls[0][0];
      expect(data.tenantId).toBe(TENANT_ID);
      expect(data.phone).toBe('+51 999 888 777');
      expect(data.phoneDigits).toBe('51999888777');
      expect(res).toEqual({ code: data.code, status: 'pending' });
      await new Promise((r) => setImmediate(r));
      expect(push.sendToTenant).toHaveBeenCalledWith(
        String(TENANT_ID),
        expect.any(Object),
        { moduleKey: 'settings' },
      );
      const email = mail.sendHtml.mock.calls[0][0];
      expect(email.to).toBe('privacidad@sol.pe');
      expect(email.html).not.toContain('999');
    });
  });

  describe('approve', () => {
    it('borra solo dentro de la empresa y marca la solicitud como hecha', async () => {
      const save = jest.fn();
      const reqDoc = {
        status: 'pending',
        phone: '+51 999 888 777',
        phoneDigits: '51999888777',
        email: 'ana@x.pe',
        save,
        toObject: () => ({ status: 'done' }),
      };
      requestModel.findOne.mockReturnValue(chain(reqDoc));
      const cid = new Types.ObjectId();
      customerModel.find.mockReturnValue(chain([{ _id: cid }]));
      customerModel.deleteMany.mockReturnValue(chain({}));
      activityModel.deleteMany.mockReturnValue(chain({}));
      leadModel.deleteMany.mockReturnValue(chain({}));
      trash.purgeContacts.mockResolvedValue(2);

      const id = String(new Types.ObjectId());
      await service.approve(String(TENANT_ID), id, 'admin@sol.pe');

      expect(requestModel.findOne.mock.calls[0][0].tenantId).toEqual(TENANT_ID);
      expect(customerModel.find.mock.calls[0][0].tenantId).toEqual(TENANT_ID);
      for (const m of [customerModel, activityModel, leadModel])
        expect(m.deleteMany.mock.calls[0][0].tenantId).toEqual(TENANT_ID);
      expect(trash.purgeContacts).toHaveBeenCalledWith(String(TENANT_ID), [
        '51999888777',
        'ana@x.pe',
      ]);
      expect(reqDoc.status).toBe('done');
      expect(reqDoc.phone).toBeUndefined();
      expect(reqDoc.email).toBeUndefined();
      expect(reqDoc).toMatchObject({
        resolvedBy: 'admin@sol.pe',
        deleted: { contacts: 1, conversations: 2 },
      });
      expect(save).toHaveBeenCalled();
    });

    it('no resuelve dos veces la misma solicitud', async () => {
      requestModel.findOne.mockReturnValue(chain({ status: 'done' }));
      await expect(
        service.approve(
          String(TENANT_ID),
          String(new Types.ObjectId()),
          'a@b.pe',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  it('genera códigos de 10 caracteres sin caracteres ambiguos', () => {
    const code = newTrackingCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{10}$/);
  });
});
