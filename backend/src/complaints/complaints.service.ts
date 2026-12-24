import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { isValidRuc } from '../billing/ruc';
import { DEFAULT_SALES_EMAIL } from '../billing/emails/billing-notices.service';
import type { EmailContent } from '../billing/emails/billing-email.templates';
import { MailService } from '../mail/mail.service';
import {
  RESPONSE_BUSINESS_DAYS,
  addBusinessDays,
  limaYear,
} from './business-days';
import {
  complaintAnswer,
  complaintCopy,
  complaintNotice,
  sheetCode,
} from './complaint-email.templates';
import {
  ComplaintSheet,
  type ComplaintProvider,
  type DocType,
} from './complaint.schema';
import type { CreateComplaintDto } from './dto/complaints.dto';

const DEFAULT_LEGAL_NAME = 'Maya IA (Maya CRM), Marcos Torres';
const DEFAULT_ADDRESS =
  'Av. San Felipe 1035, Of. 1205, Jesús María, Lima 15072, Perú';
const NUMBER_ATTEMPTS = 8;

const DOC_FORMAT: Record<DocType, (v: string) => boolean> = {
  DNI: (v) => /^\d{8}$/.test(v),
  CE: (v) => /^[A-Za-z0-9]{6,12}$/.test(v),
  PASAPORTE: (v) => /^[A-Za-z0-9]{6,12}$/.test(v),
  RUC: (v) => isValidRuc(v),
};

/** Libro de Reclamaciones virtual de Maya CRM como proveedor (HU136). */
@Injectable()
export class ComplaintsService {
  private readonly logger = new Logger(ComplaintsService.name);

  constructor(
    @InjectModel(ComplaintSheet.name) private sheets: Model<ComplaintSheet>,
    private mail: MailService,
    private config: ConfigService,
  ) {}

  private provider(): ComplaintProvider {
    const get = (k: string) => this.config.get<string>(k)?.trim();
    const ruc = get('COMPANY_RUC') ?? '';
    if (!ruc)
      this.logger.warn(
        'COMPANY_RUC sin configurar: la Hoja de Reclamación sale sin RUC',
      );
    return {
      legalName: get('COMPANY_LEGAL_NAME') || DEFAULT_LEGAL_NAME,
      ruc,
      address: get('COMPANY_ADDRESS') || DEFAULT_ADDRESS,
      code: 'MAYACRM-WEB',
    };
  }

  /** Quien atiende el libro; admite varios correos separados por coma. */
  private inbox(): string[] {
    const list = (
      this.config.get<string>('COMPLAINTS_EMAIL') ||
      this.config.get<string>('SALES_NOTIFY_EMAIL') ||
      DEFAULT_SALES_EMAIL
    )
      .split(',')
      .map((e) => e.trim())
      .filter(Boolean);
    return list.length ? list : [DEFAULT_SALES_EMAIL];
  }

  async create(dto: CreateComplaintDto, now = new Date()) {
    if (!DOC_FORMAT[dto.docType](dto.docNumber))
      throw new BadRequestException(
        `El número de ${dto.docType} no es válido: revísalo`,
      );
    const sheet = await this.insert({
      type: dto.type,
      provider: this.provider(),
      consumer: {
        name: dto.name,
        docType: dto.docType,
        docNumber: dto.docNumber,
        address: dto.address,
        email: dto.email,
        ...(dto.phone ? { phone: dto.phone } : {}),
        ...(dto.isMinor
          ? {
              guardian: {
                name: dto.guardianName!,
                address: dto.guardianAddress!,
                phone: dto.guardianPhone!,
                email: dto.guardianEmail!,
              },
            }
          : {}),
      },
      good: {
        type: dto.goodType,
        description: dto.goodDescription,
        ...(dto.amount != null
          ? { amount: dto.amount, currency: dto.currency ?? 'PEN' }
          : {}),
      },
      detail: dto.detail,
      ...(dto.request ? { request: dto.request } : {}),
      acceptedAt: now,
      dueAt: addBusinessDays(now, RESPONSE_BUSINESS_DAYS),
      year: limaYear(now),
    });

    // La hoja ya quedó registrada: un fallo de correo no la invalida.
    const notice = complaintNotice(sheet, this.panelUrl());
    const [copySent] = await Promise.all([
      this.sendCopy(sheet),
      ...this.inbox().map((to) =>
        this.trySend(to, notice, sheet, sheet.consumer.email),
      ),
    ]);
    return { ...this.publicView(sheet), copySent };
  }

  /**
   * Correlativo sin huecos: el siguiente al último, con el índice único como
   * árbitro si dos hojas llegan a la vez.
   */
  private async insert(data: Partial<ComplaintSheet>): Promise<ComplaintSheet> {
    for (let i = 0; i < NUMBER_ATTEMPTS; i++) {
      const last = await this.sheets
        .findOne({ year: data.year })
        .sort({ number: -1 })
        .select('number')
        .lean()
        .exec();
      try {
        return await this.sheets.create({
          ...data,
          number: (last?.number ?? 0) + 1,
        });
      } catch (e) {
        if ((e as { code?: number }).code !== 11000) throw e;
      }
    }
    throw new ServiceUnavailableException(
      'No pudimos registrar tu hoja en este momento. Inténtalo de nuevo.',
    );
  }

  private panelUrl(): string {
    const base =
      this.config.get<string>('FRONTEND_URL') || 'http://localhost:4200';
    return `${base.replace(/\/+$/, '')}/admin/reclamaciones`;
  }

  private async sendCopy(s: ComplaintSheet): Promise<boolean> {
    const sent = await this.trySend(
      s.consumer.email,
      complaintCopy(s),
      s,
      this.inbox()[0],
    );
    if (sent) {
      s.copySentAt = new Date();
      await this.sheets
        .updateOne({ _id: s._id }, { $set: { copySentAt: s.copySentAt } })
        .exec();
    }
    return sent;
  }

  private async trySend(
    to: string,
    content: EmailContent,
    s: ComplaintSheet,
    replyTo: string,
  ): Promise<boolean> {
    try {
      await this.mail.sendHtml({ to, ...content, replyTo });
      return true;
    } catch (e) {
      // Sin datos personales en el log: solo el número de hoja.
      this.logger.error(
        `Correo de la hoja ${sheetCode(s)} no enviado: ${(e as Error).message}`,
      );
      return false;
    }
  }

  async list(status?: string) {
    // Las abiertas van siempre completas: son las que tienen plazo legal.
    const open =
      status === 'answered'
        ? []
        : await this.sheets.find({ status: 'open' }).sort({ dueAt: 1 }).exec();
    const answered =
      status === 'open'
        ? []
        : await this.sheets
            .find({ status: 'answered' })
            .sort({ createdAt: -1 })
            .limit(500)
            .exec();
    return [...open, ...answered].map((s) => this.adminView(s));
  }

  async respond(id: string, response: string, by: string) {
    const s = await this.get(id);
    if (s.status === 'answered')
      throw new BadRequestException('Esta hoja ya tiene respuesta');
    // Solo queda como respondida si el correo salió: es la constancia legal.
    if (
      !(await this.trySend(
        s.consumer.email,
        complaintAnswer(s, response),
        s,
        this.inbox()[0],
      ))
    )
      throw new BadGatewayException(
        'No se pudo enviar la respuesta por correo. Inténtalo de nuevo.',
      );
    s.response = response;
    s.status = 'answered';
    s.answeredAt = new Date();
    s.answeredBy = by;
    await s.save();
    return this.adminView(s);
  }

  async resendCopy(id: string) {
    const s = await this.get(id);
    if (!(await this.sendCopy(s)))
      throw new BadGatewayException(
        'No se pudo enviar la copia por correo. Inténtalo de nuevo.',
      );
    return this.adminView(s);
  }

  private async get(id: string): Promise<ComplaintSheet> {
    const s = Types.ObjectId.isValid(id)
      ? await this.sheets.findById(id).exec()
      : null;
    if (!s) throw new NotFoundException('Hoja de reclamación no encontrada');
    return s;
  }

  private publicView(s: ComplaintSheet) {
    return {
      code: sheetCode(s),
      type: s.type,
      provider: s.provider,
      consumer: s.consumer,
      good: s.good,
      detail: s.detail,
      request: s.request,
      createdAt: s.createdAt,
      response: s.response,
      answeredAt: s.answeredAt,
    };
  }

  private adminView(s: ComplaintSheet) {
    return {
      ...this.publicView(s),
      id: String(s._id),
      status: s.status,
      dueAt: s.dueAt,
      answeredBy: s.answeredBy,
      copySentAt: s.copySentAt,
    };
  }
}
