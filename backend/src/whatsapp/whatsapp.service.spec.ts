import { Test } from '@nestjs/testing';
import { WhatsAppService, WaConfig } from './whatsapp.service';
import { MetaGraphClient, MetaApiError } from '../shared/meta-graph.client';
import * as transcoder from './voice-note.transcoder';

/** Cubre los envíos de Cloud API (graph.facebook.com) vía MetaGraphClient. */
describe('WhatsAppService (Cloud API)', () => {
  let service: WhatsAppService;
  let graph: { get: jest.Mock; post: jest.Mock; delete: jest.Mock };

  const config: WaConfig = {
    provider: 'cloudapi',
    waPhoneNumberId: 'phone1',
    waAccessToken: 'tok',
    waBusinessAccountId: 'waba1',
    webhookUrl: 'https://api.test/whatsapp/webhook',
  };

  beforeEach(async () => {
    graph = { get: jest.fn(), post: jest.fn(), delete: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      providers: [
        WhatsAppService,
        { provide: MetaGraphClient, useValue: graph },
      ],
    }).compile();
    service = moduleRef.get(WhatsAppService);
  });

  describe('HU97: sendOptions', () => {
    const sent = () =>
      graph.post.mock.calls.map(
        (c) => (c as [string, { json: Record<string, unknown> }])[1].json,
      );

    it('C4: hasta 3 opciones cortas van como botones de respuesta', async () => {
      graph.post.mockResolvedValue({ messages: [{ id: 'wamid.1' }] });
      const id = await service.sendOptions(
        '51999888777',
        '¿Qué curso?',
        ['Matemática', 'Comunicación'],
        config,
      );
      expect(id).toBe('wamid.1');
      expect(sent()[0]).toEqual({
        messaging_product: 'whatsapp',
        to: '51999888777',
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: '¿Qué curso?' },
          action: {
            buttons: [
              { type: 'reply', reply: { id: 'opt_1', title: 'Matemática' } },
              { type: 'reply', reply: { id: 'opt_2', title: 'Comunicación' } },
            ],
          },
        },
      });
    });

    it('C5: más de 3 (o largas) van como lista; títulos recortados a 24', async () => {
      graph.post.mockResolvedValue({});
      const long = 'Un curso por dos meses completos';
      await service.sendOptions(
        '51999888777',
        'Elige',
        ['A', 'B', 'C', long],
        config,
      );
      const interactive = sent()[0].interactive as {
        type: string;
        action: { button: string; sections: { rows: object[] }[] };
      };
      expect(interactive.type).toBe('list');
      expect(interactive.action.button).toBe('Ver opciones');
      expect(interactive.action.sections[0].rows).toHaveLength(4);
      expect(interactive.action.sections[0].rows[3]).toEqual({
        id: 'opt_4',
        title: 'Un curso por dos meses…',
        description: long,
      });
    });

    it('C6: un texto de más de 1024 caracteres va aparte y los botones con cuerpo corto', async () => {
      graph.post.mockResolvedValue({});
      await service.sendOptions(
        '51999888777',
        'x'.repeat(1100),
        ['Sí', 'No'],
        config,
      );
      const [first, second] = sent();
      expect(first.type).toBe('text');
      expect((second.interactive as { body: { text: string } }).body.text).toBe(
        'Elige una opción 👇',
      );
    });
  });

  describe('sendMessage', () => {
    it('no llama a la API con teléfono inválido', async () => {
      await service.sendMessage('123', 'hola', config);
      expect(graph.post).not.toHaveBeenCalled();
    });

    it('envía texto a /{phoneNumberId}/messages con token por header', async () => {
      graph.post.mockResolvedValue({});
      await service.sendMessage('+51 999 888 777', 'hola', config);
      expect(graph.post).toHaveBeenCalledWith(
        '/phone1/messages',
        expect.objectContaining({
          accessToken: 'tok',
          json: {
            messaging_product: 'whatsapp',
            to: '51999888777',
            type: 'text',
            text: { body: 'hola' },
          },
        }),
      );
    });

    it('a un usuario con username (BSUID) le escribe por `recipient`, no por `to`', async () => {
      graph.post.mockResolvedValue({});
      await service.sendMessage('PE.1502576394655843', 'hola', config);
      const json = (graph.post.mock.calls[0] as [string, { json: object }])[1]
        .json;
      expect(json).toEqual({
        messaging_product: 'whatsapp',
        recipient: 'PE.1502576394655843',
        type: 'text',
        text: { body: 'hola' },
      });
    });

    it('una plantilla a un BSUID también va por `recipient`', async () => {
      graph.post.mockResolvedValue({});
      await service.sendCloudApiTemplate(
        'US.ENT.506847293015824',
        'hola',
        'es',
        [],
        config,
      );
      const json = (
        graph.post.mock.calls[0] as [string, { json: Record<string, unknown> }]
      )[1].json;
      expect(json.recipient).toBe('US.ENT.506847293015824');
      expect(json.to).toBeUndefined();
    });

    it('envía imagen con caption', async () => {
      graph.post.mockResolvedValue({});
      await service.sendMessage(
        '51999888777',
        'mira',
        config,
        'https://x/foto.jpg',
        'image',
      );
      const payload = (graph.post.mock.calls[0] as [string, { json: any }])[1]
        .json;
      expect(payload.type).toBe('image');
      expect(payload.image).toEqual({
        link: 'https://x/foto.jpg',
        caption: 'mira',
      });
    });

    it('envía audio sin caption', async () => {
      graph.post.mockResolvedValue({});
      await service.sendMessage(
        '51999888777',
        '',
        config,
        'https://x/nota.ogg',
        'audio',
      );
      const payload = (graph.post.mock.calls[0] as [string, { json: any }])[1]
        .json;
      expect(payload.type).toBe('audio');
      expect(payload.audio).toEqual({ link: 'https://x/nota.ogg' });
    });

    describe('nota de voz que no es OGG', () => {
      const realFetch = global.fetch;
      afterEach(() => {
        global.fetch = realFetch;
        jest.restoreAllMocks();
      });

      it('la convierte a OGG, la sube a /media y envía por id', async () => {
        global.fetch = jest.fn().mockResolvedValue({
          ok: true,
          arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
        });
        jest
          .spyOn(transcoder, 'toOggOpus')
          .mockResolvedValue(Buffer.from('OggS'));
        graph.post
          .mockResolvedValueOnce({ id: 'media-1' })
          .mockResolvedValueOnce({ messages: [{ id: 'wamid.a' }] });

        const id = await service.sendMessage(
          '51999888777',
          '',
          config,
          'https://x/nota.m4a',
          'audio',
        );

        expect(transcoder.toOggOpus).toHaveBeenCalled();
        const [path, opts] = graph.post.mock.calls[0] as [
          string,
          { multipart: FormData },
        ];
        expect(path).toBe('/phone1/media');
        expect(opts.multipart.get('type')).toBe('audio/ogg');
        const payload = (graph.post.mock.calls[1] as [string, { json: any }])[1]
          .json;
        expect(payload.audio).toEqual({ id: 'media-1' });
        expect(id).toBe('wamid.a');
      });

      it('si la conversión falla, envía el enlace original', async () => {
        global.fetch = jest.fn().mockResolvedValue({
          ok: true,
          arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
        });
        jest
          .spyOn(transcoder, 'toOggOpus')
          .mockRejectedValue(new Error('spawn ffmpeg ENOENT'));
        graph.post.mockResolvedValue({});

        await service.sendMessage(
          '51999888777',
          '',
          config,
          'https://x/nota.m4a',
          'audio',
        );

        expect(graph.post).toHaveBeenCalledTimes(1);
        const payload = (graph.post.mock.calls[0] as [string, { json: any }])[1]
          .json;
        expect(payload.audio).toEqual({ link: 'https://x/nota.m4a' });
      });
    });

    it('envía documento con filename derivado de la URL', async () => {
      graph.post.mockResolvedValue({});
      await service.sendMessage(
        '51999888777',
        'la carta',
        config,
        'https://x/carta.pdf',
        'document',
      );
      const payload = (graph.post.mock.calls[0] as [string, { json: any }])[1]
        .json;
      expect(payload.type).toBe('document');
      expect(payload.document).toEqual({
        link: 'https://x/carta.pdf',
        caption: 'la carta',
        filename: 'carta.pdf',
      });
    });

    it('traduce el MetaApiError al Error histórico "CloudAPI <status>: <msg>"', async () => {
      graph.post.mockRejectedValue(new MetaApiError('token expired', 401));
      await expect(
        service.sendMessage('51999888777', 'x', config),
      ).rejects.toThrow('CloudAPI 401: token expired');
    });

    it('incluye el código de Meta en el error para poder clasificarlo', async () => {
      graph.post.mockRejectedValue(
        new MetaApiError('Business eligibility payment issue', 400, {
          error: {
            code: 131042,
            message: 'Business eligibility payment issue',
          },
        }),
      );
      await expect(
        service.sendMessage('51999888777', 'x', config),
      ).rejects.toThrow(
        'CloudAPI 400 #131042: Business eligibility payment issue',
      );
    });
  });

  describe('setContactBlocked', () => {
    const body = {
      accessToken: 'tok',
      json: {
        messaging_product: 'whatsapp',
        block_users: [{ user: '51999888777' }],
      },
    };

    it('bloquea con POST a /{phoneNumberId}/block_users', async () => {
      graph.post.mockResolvedValue({ block_users: { added_users: [{}] } });
      await service.setContactBlocked(config, '+51 999 888 777', true);
      expect(graph.post).toHaveBeenCalledWith('/phone1/block_users', body);
    });

    it('desbloquea con DELETE al mismo recurso', async () => {
      graph.delete.mockResolvedValue({});
      await service.setContactBlocked(config, '51999888777', false);
      expect(graph.delete).toHaveBeenCalledWith('/phone1/block_users', body);
    });

    it('lanza si Meta devuelve el usuario en failed_users', async () => {
      graph.post.mockResolvedValue({
        block_users: {
          failed_users: [{ errors: [{ message: 'Fuera de la ventana' }] }],
        },
      });
      await expect(
        service.setContactBlocked(config, '51999888777', true),
      ).rejects.toThrow('Fuera de la ventana');
    });

    it('traduce el MetaApiError', async () => {
      graph.post.mockRejectedValue(new MetaApiError('nope', 400, {}));
      await expect(
        service.setContactBlocked(config, '51999888777', true),
      ).rejects.toThrow('Cloud API 400: nope');
    });
  });

  describe('sendCloudApiTemplate', () => {
    it('envía la plantilla con variables de body', async () => {
      graph.post.mockResolvedValue({});
      await service.sendCloudApiTemplate(
        '51999888777',
        'bienvenida',
        'es',
        ['Ana'],
        config,
      );
      expect(graph.post).toHaveBeenCalledWith(
        '/phone1/messages',
        expect.objectContaining({
          accessToken: 'tok',
          json: expect.objectContaining({
            messaging_product: 'whatsapp',
            to: '51999888777',
            type: 'template',
            template: {
              name: 'bienvenida',
              language: { code: 'es' },
              components: [
                { type: 'body', parameters: [{ type: 'text', text: 'Ana' }] },
              ],
            },
          }),
        }),
      );
    });

    it('sin variables no manda components de body', async () => {
      graph.post.mockResolvedValue({});
      await service.sendCloudApiTemplate(
        '51999888777',
        'bienvenida',
        'es',
        [],
        config,
      );
      const payload = (graph.post.mock.calls[0] as [string, { json: any }])[1]
        .json;
      expect(payload.template.components).toEqual([]);
    });

    it('traduce el error con el prefijo de plantillas', async () => {
      graph.post.mockRejectedValue(new MetaApiError('template not found', 404));
      await expect(
        service.sendCloudApiTemplate('51999888777', 'x', 'es', [], config),
      ).rejects.toThrow('CloudAPI template 404: template not found');
    });
  });

  describe('registerCloudApiWebhook', () => {
    it('solo aplica a cuentas Cloud API', async () => {
      const res = await service.registerCloudApiWebhook({ provider: 'none' });
      expect(res.success).toBe(false);
      expect(graph.post).not.toHaveBeenCalled();
    });

    it('suscribe la app al WABA con override_callback_uri', async () => {
      graph.post.mockResolvedValue({ success: true });
      const res = await service.registerCloudApiWebhook(config, 'vtok');
      expect(res).toEqual({
        success: true,
        message: 'Webhook suscripto correctamente',
      });
      expect(graph.post).toHaveBeenCalledWith(
        '/waba1/subscribed_apps',
        expect.objectContaining({
          accessToken: 'tok',
          json: {
            override_callback_uri: config.webhookUrl,
            verify_token: 'vtok',
          },
        }),
      );
    });

    it('devuelve el mensaje de error de Meta sin lanzar', async () => {
      graph.post.mockRejectedValue(new MetaApiError('no permission', 403));
      const res = await service.registerCloudApiWebhook(config);
      expect(res).toEqual({ success: false, message: 'no permission' });
    });
  });

  describe('getStatus (cloudapi)', () => {
    it('reporta no configurado si faltan credenciales', async () => {
      const res = await service.getStatus({ provider: 'cloudapi' });
      expect(res).toMatchObject({ configured: false, connected: false });
      expect(graph.get).not.toHaveBeenCalled();
    });

    it('conectado con número y nombre verificado', async () => {
      graph.get.mockResolvedValue({
        display_phone_number: '+51 999',
        verified_name: 'Mi Bar',
      });
      const res = await service.getStatus(config);
      expect(res).toEqual({
        provider: 'cloudapi',
        configured: true,
        connected: true,
        phoneNumber: '+51 999',
        state: 'Mi Bar',
      });
      expect(graph.get).toHaveBeenCalledWith(
        '/phone1',
        expect.objectContaining({
          accessToken: 'tok',
          params: { fields: 'display_phone_number,verified_name' },
        }),
      );
    });

    it('desconectado con el mensaje de error de Meta', async () => {
      graph.get.mockRejectedValue(
        new MetaApiError('Unsupported get request', 400),
      );
      const res = await service.getStatus(config);
      expect(res).toEqual({
        provider: 'cloudapi',
        configured: true,
        connected: false,
        error: 'Unsupported get request',
      });
    });
  });
});
