import { UnauthorizedException, type RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { signMetaBody } from '../shared/meta-signature';
import { InstagramWebhookController } from './instagram-webhook.controller';
import { MessengerWebhookController } from './messenger-webhook.controller';
import type { InstagramAccountsService } from '../instagram-accounts/instagram-accounts.service';
import type { MessengerAccountsService } from '../messenger-accounts/messenger-accounts.service';
import type { ConversationsService } from './conversations.service';
import type { LeadAdsService } from '../lead-ads/lead-ads.service';

const flush = () => new Promise((r) => setImmediate(r));

function config(env: Record<string, string | undefined>) {
  return { get: (k: string) => env[k] } as unknown as ConfigService;
}

function req(body: string) {
  return { rawBody: Buffer.from(body) } as RawBodyRequest<Request>;
}

describe('Webhooks de Meta (HU115)', () => {
  const conversations = {
    handleInstagramInbound: jest.fn().mockResolvedValue(undefined),
    handleMessengerInbound: jest.fn().mockResolvedValue(undefined),
  };
  beforeEach(() => jest.clearAllMocks());

  describe('Instagram', () => {
    const accounts = {
      findByIgUserId: jest.fn().mockResolvedValue({ _id: 'a1', active: true }),
    };
    const make = (env: Record<string, string | undefined>) =>
      new InstagramWebhookController(
        accounts as unknown as InstagramAccountsService,
        conversations as unknown as ConversationsService,
        config(env),
      );
    const batch = JSON.stringify({
      object: 'instagram',
      entry: [
        {
          id: 'IG1',
          messaging: [
            { sender: { id: 'u1' }, message: { mid: 'm1', text: 'hola' } },
            { sender: { id: 'u2' }, message: { mid: 'm2', text: 'precio' } },
          ],
        },
        {
          id: 'IG1',
          messaging: [
            { sender: { id: 'u3' }, message: { mid: 'm3', text: 'info' } },
          ],
        },
      ],
    });

    it('C1: rechaza una firma inválida o ausente con 401', () => {
      const c = make({ INSTAGRAM_APP_SECRET: 'ig-secret' });
      expect(() =>
        c.inbound(JSON.parse(batch), req(batch), signMetaBody(batch, 'otro')),
      ).toThrow(UnauthorizedException);
      expect(() => c.inbound(JSON.parse(batch), req(batch))).toThrow(
        UnauthorizedException,
      );
      expect(conversations.handleInstagramInbound).not.toHaveBeenCalled();
    });

    it('C3: sin secretos en el servidor rechaza todo', () => {
      const c = make({});
      expect(() =>
        c.inbound(JSON.parse(batch), req(batch), signMetaBody(batch, 'x')),
      ).toThrow(UnauthorizedException);
    });

    it('C2/C4: con la firma de la app de Instagram procesa todos los eventos del lote', async () => {
      const c = make({ INSTAGRAM_APP_SECRET: 'ig-secret' });
      expect(
        c.inbound(
          JSON.parse(batch),
          req(batch),
          signMetaBody(batch, 'ig-secret'),
        ),
      ).toEqual({ received: true });
      await flush();
      expect(conversations.handleInstagramInbound).toHaveBeenCalledTimes(3);
    });

    it('acepta también la firma con el secreto de Facebook', async () => {
      const c = make({
        INSTAGRAM_APP_SECRET: 'ig-secret',
        FACEBOOK_APP_SECRET: 'fb-secret',
      });
      c.inbound(
        JSON.parse(batch),
        req(batch),
        signMetaBody(batch, 'fb-secret'),
      );
      await flush();
      expect(conversations.handleInstagramInbound).toHaveBeenCalledTimes(3);
    });

    it('un evento que falla no impide procesar los demás', async () => {
      conversations.handleInstagramInbound
        .mockRejectedValueOnce(new Error('boom'))
        .mockResolvedValue(undefined);
      const c = make({ INSTAGRAM_APP_SECRET: 'ig-secret' });
      c.inbound(
        JSON.parse(batch),
        req(batch),
        signMetaBody(batch, 'ig-secret'),
      );
      await flush();
      expect(conversations.handleInstagramInbound).toHaveBeenCalledTimes(3);
    });
  });

  describe('Messenger', () => {
    const accounts = {
      findByPageId: jest.fn().mockResolvedValue({ _id: 'p1', active: true }),
    };
    const leadAds = { handleWebhook: jest.fn().mockResolvedValue(undefined) };
    const make = (env: Record<string, string | undefined>) =>
      new MessengerWebhookController(
        accounts as unknown as MessengerAccountsService,
        conversations as unknown as ConversationsService,
        config(env),
        leadAds as unknown as LeadAdsService,
      );
    const env = { FACEBOOK_APP_SECRET: 'fb-secret', FACEBOOK_APP_ID: '777' };
    const send = (c: MessengerWebhookController, payload: object) => {
      const body = JSON.stringify(payload);
      return c.inbound(payload, req(body), signMetaBody(body, 'fb-secret'));
    };

    it('C1: rechaza la firma inválida, también para los leads', () => {
      const c = make(env);
      const body = JSON.stringify({
        object: 'page',
        entry: [{ id: 'P1', changes: [{ field: 'leadgen', value: {} }] }],
      });
      expect(() =>
        c.inbound(JSON.parse(body), req(body), signMetaBody(body, 'otro')),
      ).toThrow(UnauthorizedException);
      expect(leadAds.handleWebhook).not.toHaveBeenCalled();
    });

    it('C3: sin FACEBOOK_APP_SECRET rechaza', () => {
      const c = make({});
      expect(() => send(c, { object: 'page', entry: [] })).toThrow(
        UnauthorizedException,
      );
    });

    it('C4: procesa todos los mensajes de todas las entradas', async () => {
      send(make(env), {
        object: 'page',
        entry: [
          {
            id: 'P1',
            messaging: [
              { sender: { id: 'u1' }, message: { mid: 'a', text: '1' } },
              { sender: { id: 'u2' }, message: { mid: 'b', text: '2' } },
            ],
          },
          {
            id: 'P1',
            messaging: [
              { sender: { id: 'u3' }, message: { mid: 'c', text: '3' } },
            ],
          },
        ],
      });
      await flush();
      expect(conversations.handleMessengerInbound).toHaveBeenCalledTimes(3);
    });

    it('C6: ignora el eco de la propia app y archiva el de otra app como enviado', async () => {
      send(make(env), {
        object: 'page',
        entry: [
          {
            id: 'P1',
            messaging: [
              {
                sender: { id: 'P1' },
                recipient: { id: 'u1' },
                message: {
                  mid: 'e1',
                  text: 'de Maya',
                  is_echo: true,
                  app_id: 777,
                },
              },
              {
                sender: { id: 'P1' },
                recipient: { id: 'u1' },
                message: {
                  mid: 'e2',
                  text: 'desde el móvil',
                  is_echo: true,
                  app_id: 263902037430900,
                },
              },
            ],
          },
        ],
      });
      await flush();
      expect(conversations.handleMessengerInbound).toHaveBeenCalledTimes(1);
      const [, inbound] = conversations.handleMessengerInbound.mock
        .calls[0] as [
        unknown,
        { contact: string; fromMe?: boolean; externalId: string },
      ];
      expect(inbound).toMatchObject({
        contact: 'u1',
        fromMe: true,
        externalId: 'e2',
      });
    });

    it('los leads firmados se procesan', async () => {
      send(make(env), {
        object: 'page',
        entry: [
          {
            id: 'P1',
            changes: [{ field: 'leadgen', value: { leadgen_id: 'L1' } }],
          },
        ],
      });
      await flush();
      expect(leadAds.handleWebhook).toHaveBeenCalledWith('P1', {
        leadgen_id: 'L1',
      });
    });
  });
});
