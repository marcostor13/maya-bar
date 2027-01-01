import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import * as fs from 'fs';
import * as path from 'path';
import * as QRCode from 'qrcode';

export interface EmailDesign {
  subject: string;
  headerImageUrl: string;
  bannerImageUrl: string;
  title: string;
  intro: string;
  accent: string;
  bgColor: string;
  cardColor: string;
  textColor: string;
  ticketLabel: string;
  footerNote: string;
  footerText: string;
  showTicket: boolean;
}

export const DEFAULT_EMAIL_DESIGN: EmailDesign = {
  subject: '',
  headerImageUrl: '',
  bannerImageUrl: '',
  title: '¡Tu entrada está lista!',
  intro: 'Hola {name}, te has registrado con éxito para {eventTitle}.',
  accent: '#0B6E78',
  bgColor: '#f3f4f6',
  cardColor: '#ffffff',
  textColor: '#111827',
  ticketLabel: 'Tu Código de Acceso',
  footerNote: 'Presenta este código al llegar para tu check-in.',
  footerText: '© 2026 Maya CRM. Gestionado por BAR.',
  showTicket: true,
};

/** Marca con la que sale un correo de plataforma (HU72). */
export interface MailBrand {
  appName: string;
  logo?: string;
}

const escapeAttr = (v: string) =>
  v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

@Injectable()
export class MailService {
  private resend: Resend | null = null;
  private readonly logger = new Logger(MailService.name);
  private logoBase64: string | null = null;

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('RESEND_API_KEY');
    if (apiKey) {
      this.resend = new Resend(apiKey);
    } else {
      this.logger.warn(
        'RESEND_API_KEY is not defined. Emails will be mocked and logged to the console.',
      );
    }

    // Intentar cargar el logo para adjuntarlo como CID
    try {
      const logoPath = path.join(
        process.cwd(),
        '..',
        'frontend',
        'public',
        'logo.png',
      );
      if (fs.existsSync(logoPath)) {
        this.logoBase64 = fs.readFileSync(logoPath).toString('base64');
      }
    } catch (err) {
      this.logger.error('No se pudo cargar el logo para los correos', err);
    }
  }

  private formatDate(dateStr: string): string {
    try {
      const date = new Date(dateStr + 'T12:00:00'); // Evitar problemas de timezone
      const options: Intl.DateTimeFormatOptions = {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      };
      const formatted = date.toLocaleDateString('es-ES', options);
      return formatted.charAt(0).toUpperCase() + formatted.slice(1);
    } catch {
      return dateStr;
    }
  }

  /** Hay proveedor de correo: sin él los códigos solo se escriben en el log. */
  get isConfigured(): boolean {
    return this.resend !== null;
  }

  async sendPasswordResetEmail(email: string, code: string, brand?: MailBrand) {
    await this.sendCodeEmail({
      email,
      code,
      brand,
      subject: 'Recuperación de contraseña - Maya CRM',
      title: 'Recuperar contraseña',
      intro:
        'Utiliza el siguiente código para restablecer tu acceso. Expira en 15 minutos.',
      footer:
        'Si no solicitaste este cambio, puedes ignorar este mensaje de seguridad.',
    });
  }

  async sendEmailVerificationEmail(email: string, code: string) {
    await this.sendCodeEmail({
      email,
      code,
      subject: 'Confirma tu correo - Maya CRM',
      title: 'Confirma tu correo',
      intro:
        'Escribe este código en Maya CRM para activar tu cuenta. Expira en 30 minutos.',
      footer: 'Si no creaste una cuenta en Maya CRM, ignora este mensaje.',
    });
  }

  /** Código del segundo factor por correo (HU62). */
  async sendTwoFactorCodeEmail(email: string, code: string, brand?: MailBrand) {
    await this.sendCodeEmail({
      email,
      code,
      brand,
      subject: 'Tu código de acceso - Maya CRM',
      title: 'Código de acceso',
      intro:
        'Escribe este código para terminar de entrar a Maya CRM. Expira en 10 minutos.',
      footer:
        'Si no estabas entrando, alguien tiene tu contraseña: cámbiala cuanto antes.',
    });
  }

  private async sendCodeEmail(params: {
    email: string;
    code: string;
    subject: string;
    title: string;
    intro: string;
    footer: string;
    /** Marca blanca de la agencia (HU72): reemplaza "Maya CRM" y el logo. */
    brand?: MailBrand;
  }) {
    const b = params.brand?.appName ? params.brand : null;
    const rebrand = (t: string) => (b ? t.replace(/Maya CRM/g, b.appName) : t);
    const { email, code } = params;
    const [subject, title, intro, footer] = [
      params.subject,
      params.title,
      params.intro,
      params.footer,
    ].map(rebrand);
    const logoTag = b
      ? b.logo
        ? `<img src="${escapeAttr(b.logo)}" alt="${escapeAttr(b.appName)}" style="height: 48px; width: auto;" />`
        : `<strong style="font-size: 20px; color: #111827;">${escapeAttr(b.appName)}</strong>`
      : '<img src="cid:logo" alt="Maya CRM" style="height: 48px; width: auto;" />';
    const html = `
      <div style="font-family: 'Inter', Arial, sans-serif; background-color: #f9fafb; padding: 40px 20px;">
        <div style="max-width: 500px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);">
          <div style="padding: 40px; text-align: center;">
            <div style="margin-bottom: 24px;">
              ${logoTag}
            </div>
            <h2 style="color: #111827; font-size: 22px; font-weight: 700; margin-bottom: 12px;">${title}</h2>
            <p style="color: #4b5563; font-size: 16px; line-height: 1.6; margin-bottom: 32px;">
              ${intro}
            </p>
            
            <div style="background-color: #E2F6F7; border: 2px dashed #35C5CF; padding: 24px; border-radius: 16px; margin-bottom: 32px;">
              <span style="font-family: monospace; font-size: 42px; font-weight: 800; letter-spacing: 8px; color: #0B6E78;">${code}</span>
            </div>
            
            <p style="color: #9ca3af; font-size: 13px;">
              ${footer}
            </p>
          </div>
        </div>
      </div>
    `;

    if (this.resend) {
      try {
        const sent = await this.resend.emails.send({
          from: b
            ? MailService.PLATFORM_FROM.replace(
                /^[^<]+</,
                `${b.appName.replace(/[<>"]/g, '')} <`,
              )
            : MailService.PLATFORM_FROM,
          to: email,
          subject,
          html,

          attachments:
            !b && this.logoBase64
              ? [
                  {
                    filename: 'logo.png',
                    content: Buffer.from(this.logoBase64, 'base64'),
                    cid: 'logo',
                  } as any,
                ]
              : [],
        });
        // El SDK no lanza: un rechazo (dominio sin verificar, clave inválida) llega en `error`.
        if (sent.error) throw new Error(sent.error.message);
        this.logger.log(`${subject} → ${email}`);
      } catch (error) {
        this.logger.error(`Failed to send email to ${email}`, error);
      }
    } else {
      this.logger.log(`[MOCK EMAIL] To: ${email} | Subject: ${subject}`);
      this.logger.log(`[MOCK EMAIL] Content: code ${code}`);
    }
  }

  async sendReservationEmail(data: {
    email: string;
    guestName: string;
    localName: string;
    date: string;
    turno: string;
    partySize: number;
    token: string;
  }) {
    const confirmationUrl = `http://localhost:4200/book/confirm/${data.token}`;
    const friendlyDate = this.formatDate(data.date);
    const subject = `Tu reserva en ${data.localName} - Maya CRM`;

    const html = `
      <div style="font-family: 'Inter', 'Poppins', Arial, sans-serif; background-color: #f3f4f6; padding: 48px 20px;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 32px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);">
          <div style="padding: 48px 40px;">
            <!-- Logo area -->
            <div style="text-align: center; margin-bottom: 40px;">
              <img src="cid:logo" alt="Maya CRM" style="height: 60px; width: auto;" />
            </div>

            <h2 style="color: #111827; font-size: 26px; font-weight: 700; margin-bottom: 16px; text-align: center;">¡Hola, ${data.guestName}!</h2>
            <p style="color: #4b5563; font-size: 18px; line-height: 1.6; text-align: center; margin-bottom: 40px;">
              Hemos recibido tu solicitud para <strong>${data.localName}</strong>. 
              Por favor, confirma los detalles a continuación.
            </p>
            
            <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 24px; padding: 32px; margin-bottom: 40px;">
              <div style="margin-bottom: 20px; border-bottom: 1px solid #f3f4f6; padding-bottom: 20px;">
                <div style="color: #9ca3af; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Día seleccionado</div>
                <div style="color: #111827; font-size: 20px; font-weight: 700;">${friendlyDate}</div>
              </div>
              
              <div style="display: flex; gap: 20px;">
                <div style="flex: 1;">
                  <div style="color: #9ca3af; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Hora</div>
                  <div style="color: #111827; font-size: 20px; font-weight: 700;">${data.turno}</div>
                </div>
                <div style="flex: 1;">
                  <div style="color: #9ca3af; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Invitados</div>
                  <div style="color: #111827; font-size: 20px; font-weight: 700;">${data.partySize} personas</div>
                </div>
              </div>
            </div>

            <div style="text-align: center;">
              <a href="${confirmationUrl}" style="background-color: #0B6E78; color: #ffffff; padding: 20px 48px; border-radius: 9999px; text-decoration: none; font-size: 18px; font-weight: 700; display: inline-block; box-shadow: 0 10px 15px -3px rgba(11, 110, 120, 0.3);">
                Confirmar mi Asistencia
              </a>
              <p style="color: #9ca3af; font-size: 14px; margin-top: 24px;">
                ¿Cambio de planes? Por favor, avísanos con anticipación.
              </p>
            </div>
          </div>
          
          <div style="background-color: #111827; padding: 24px; text-align: center;">
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">
              © 2026 Maya CRM. Todos los derechos reservados.
            </p>
          </div>
        </div>
      </div>
    `;

    if (this.resend) {
      try {
        const sent = await this.resend.emails.send({
          from: MailService.PLATFORM_FROM,
          to: data.email,
          subject,
          html,

          attachments: this.logoBase64
            ? [
                {
                  filename: 'logo.png',
                  content: Buffer.from(this.logoBase64, 'base64'),
                  cid: 'logo',
                } as any,
              ]
            : [],
        });
        // El SDK no lanza: un rechazo (dominio sin verificar, clave inválida) llega en `error`.
        if (sent.error) throw new Error(sent.error.message);
        this.logger.log(`Reservation email sent to ${data.email}`);
      } catch (error) {
        this.logger.error(
          `Failed to send reservation email to ${data.email}`,
          error,
        );
      }
    } else {
      this.logger.log(`[MOCK EMAIL] To: ${data.email} | Subject: ${subject}`);
      this.logger.log(
        `[MOCK EMAIL] Content: Reservation details for ${data.guestName} at ${data.localName}`,
      );
    }
  }

  async sendEventConfirmationEmail(data: {
    email: string;
    name: string;
    eventTitle: string;
    eventDate: string;
    eventTime?: string;
    ticketCode: string;
    partySize: number;
    design?: EmailDesign | null;
  }) {
    const friendlyDate = this.formatDate(data.eventDate);
    const d = { ...DEFAULT_EMAIL_DESIGN, ...(data.design ?? {}) };

    const interpolate = (tpl: string) =>
      tpl
        .replace(/\{name\}/g, data.name)
        .replace(/\{eventTitle\}/g, data.eventTitle);

    const subject = d.subject?.trim()
      ? interpolate(d.subject)
      : `Confirmación: ${data.eventTitle} - Maya CRM`;

    // Cabecera: imagen personalizada (URL) o el logo de Maya CRM adjunto vía CID.
    const usesCustomHeader = !!d.headerImageUrl?.trim();
    const headerImg = usesCustomHeader
      ? `<img src="${d.headerImageUrl}" alt="" style="max-height: 80px; width: auto; max-width: 100%;" />`
      : `<img src="cid:logo" alt="Maya CRM" style="height: 60px; width: auto;" />`;

    const bannerHtml = d.bannerImageUrl?.trim()
      ? `<div style="margin-bottom: 32px;"><img src="${d.bannerImageUrl}" alt="" style="width: 100%; border-radius: 20px; display: block;" /></div>`
      : '';

    let qrBuffer: Buffer | null = null;
    if (d.showTicket) {
      try {
        qrBuffer = await QRCode.toBuffer(data.ticketCode, {
          width: 240,
          margin: 1,
        });
      } catch (error) {
        this.logger.error('No se pudo generar el QR de la invitación', error);
      }
    }

    const ticketHtml = d.showTicket
      ? `<div style="margin-bottom: 20px; text-align: center;">
                <div style="color: #9ca3af; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">${d.ticketLabel}</div>
                ${qrBuffer ? `<img src="cid:ticketqr" alt="Código QR" style="width:180px;height:180px;margin:8px 0;" />` : ''}
                <div>
                <div style="background: ${d.accent}; color: #fff; display: inline-block; padding: 12px 24px; border-radius: 12px; font-family: monospace; font-size: 28px; font-weight: 800; letter-spacing: 4px; margin-top: 8px;">
                  ${data.ticketCode}
                </div>
                </div>
              </div>`
      : '';

    const html = `
      <div style="font-family: 'Inter', 'Poppins', Arial, sans-serif; background-color: ${d.bgColor}; padding: 48px 20px;">
        <div style="max-width: 600px; margin: 0 auto; background-color: ${d.cardColor}; border-radius: 32px; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);">
          <div style="padding: 48px 40px;">
            <div style="text-align: center; margin-bottom: 40px;">
              ${headerImg}
            </div>

            ${bannerHtml}

            <h2 style="color: ${d.textColor}; font-size: 26px; font-weight: 700; margin-bottom: 16px; text-align: center;">${interpolate(d.title)}</h2>
            <p style="color: #4b5563; font-size: 18px; line-height: 1.6; text-align: center; margin-bottom: 40px;">
              ${interpolate(d.intro)}
            </p>

            <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 24px; padding: 32px; margin-bottom: 40px; text-align: left;">
              <div style="margin-bottom: 20px; border-bottom: 1px solid #f3f4f6; padding-bottom: 20px;">
                <div style="color: #9ca3af; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Evento y Fecha</div>
                <div style="color: ${d.textColor}; font-size: 20px; font-weight: 700;">${data.eventTitle}</div>
                <div style="color: #4b5563; font-size: 16px;">${friendlyDate}${data.eventTime ? ' · ' + data.eventTime : ''}</div>
              </div>

              ${ticketHtml}

              <div>
                <div style="color: #9ca3af; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Personas</div>
                <div style="color: ${d.textColor}; font-size: 18px; font-weight: 700;">${data.partySize} ${data.partySize === 1 ? 'persona' : 'personas'}</div>
              </div>
            </div>

            <div style="text-align: center;">
              <p style="color: #4b5563; font-size: 15px; margin-bottom: 24px;">
                ${interpolate(d.footerNote)}
              </p>
              <p style="color: #9ca3af; font-size: 13px;">
                Si tienes dudas, contacta directamente con el local.
              </p>
            </div>
          </div>

          <div style="background-color: #111827; padding: 24px; text-align: center;">
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">
              ${d.footerText}
            </p>
          </div>
        </div>
      </div>
    `;

    if (this.resend) {
      try {
        const attachments: any[] = [];
        if (!usesCustomHeader && this.logoBase64) {
          attachments.push({
            filename: 'logo.png',
            content: Buffer.from(this.logoBase64, 'base64'),
            cid: 'logo',
          });
        }
        if (qrBuffer) {
          attachments.push({
            filename: 'ticket-qr.png',
            content: qrBuffer,
            cid: 'ticketqr',
          });
        }
        const sent = await this.resend.emails.send({
          from: MailService.PLATFORM_FROM,
          to: data.email,
          subject,
          html,
          attachments,
        });
        // El SDK no lanza: un rechazo (dominio sin verificar, clave inválida) llega en `error`.
        if (sent.error) throw new Error(sent.error.message);
        this.logger.log(`Event confirmation email sent to ${data.email}`);
      } catch (error) {
        this.logger.error(`Failed to send event email to ${data.email}`, error);
      }
    } else {
      this.logger.log(`[MOCK EMAIL] To: ${data.email} | Subject: ${subject}`);
      this.logger.log(`[MOCK EMAIL] Ticket: ${data.ticketCode}`);
    }
  }

  /** Remitente de la plataforma, usado cuando la empresa no envía con su buzón. */
  static readonly PLATFORM_FROM = 'Maya CRM <hola@mayacrm.site>';

  /**
   * Envía un HTML ya armado (plantillas de email). A diferencia de
   * `sendCampaign` no envuelve nada: el diseño es el de la plantilla.
   * Devuelve el id del proveedor, o `mock` si no hay Resend configurado.
   */
  async sendHtml(params: {
    to: string;
    subject: string;
    html: string;
    text?: string;
    fromName?: string;
    replyTo?: string;
    headers?: Record<string, string>;
  }): Promise<string> {
    if (!this.resend) {
      this.logger.log(
        `[MOCK HTML EMAIL] To: ${params.to} | Subject: ${params.subject}`,
      );
      return 'mock';
    }
    const address = MailService.PLATFORM_FROM.replace(/^.*</, '<');
    const from = params.fromName
      ? `${params.fromName.replace(/[<>"]/g, '')} ${address}`
      : MailService.PLATFORM_FROM;
    const res = await this.resend.emails.send({
      from,
      to: params.to,
      subject: params.subject,
      html: params.html,
      ...(params.text ? { text: params.text } : {}),
      ...(params.replyTo ? { replyTo: params.replyTo } : {}),
      ...(params.headers ? { headers: params.headers } : {}),
    });
    if (res.error) throw new Error(res.error.message);
    return res.data?.id ?? '';
  }

  async sendCampaign(params: {
    to: string;
    name: string;
    subject: string;
    body: string;
    mediaUrl?: string;
    mediaType?: 'image' | 'video';
  }) {
    const mediaHtml = params.mediaUrl
      ? params.mediaType === 'video'
        ? `<div style="text-align:center;margin-bottom:24px;"><video src="${params.mediaUrl}" controls style="max-width:100%;border-radius:16px;"></video></div>`
        : `<div style="text-align:center;margin-bottom:24px;"><img src="${params.mediaUrl}" alt="" style="max-width:100%;border-radius:16px;" /></div>`
      : '';
    const html = `
      <div style="font-family: 'Inter', Arial, sans-serif; background-color: #f9fafb; padding: 40px 20px;">
        <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);">
          <div style="padding: 40px;">
            ${this.logoBase64 ? '<div style="text-align:center;margin-bottom:32px;"><img src="cid:logo" alt="Maya CRM" style="height:48px;width:auto;" /></div>' : ''}
            ${mediaHtml}
            <div style="font-size: 16px; color: #374151; line-height: 1.7; white-space: pre-wrap;">${params.body.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
          </div>
          <div style="background-color: #111827; padding: 20px; text-align: center;">
            <p style="color: #9ca3af; font-size: 12px; margin: 0;">© 2026 Maya CRM</p>
          </div>
        </div>
      </div>
    `;

    if (this.resend) {
      const sent = await this.resend.emails.send({
        from: MailService.PLATFORM_FROM,
        to: params.to,
        subject: params.subject,
        html,

        attachments: this.logoBase64
          ? [
              {
                filename: 'logo.png',
                content: Buffer.from(this.logoBase64, 'base64'),
                cid: 'logo',
              } as any,
            ]
          : [],
      });
      // Quien llama decide qué hacer con el fallo; no debe contarlo como enviado.
      if (sent.error) throw new Error(sent.error.message);
    } else {
      this.logger.log(
        `[MOCK CAMPAIGN] To: ${params.to} | Subject: ${params.subject}`,
      );
    }
  }
}
