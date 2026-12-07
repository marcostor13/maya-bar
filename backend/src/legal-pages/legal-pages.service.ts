import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'crypto';
import { Model, Types } from 'mongoose';
import { Tenant, TenantLegalProfile } from '../tenants/tenant.schema';
import { Customer } from '../customers/customer.schema';
import { ContactActivity } from '../customers/contact-activity.schema';
import { Lead } from '../leads/lead.schema';
import { ConversationTrashService } from '../conversations/conversation-trash.service';
import { PushService } from '../push/push.service';
import { MailService } from '../mail/mail.service';
import { normalizePhone } from '../shared/phone';
import { DataDeletionRequest } from './data-deletion-request.schema';
import {
  CreateDeletionRequestDto,
  UpdateLegalProfileDto,
} from './dto/legal-pages.dto';

export const LEGAL_PATHS = {
  privacy: 'privacidad',
  terms: 'terminos',
  deletion: 'eliminacion-datos',
} as const;

/** Lo único que se publica de la empresa (lista explícita, R11). */
export interface PublicLegalProfile {
  slug: string;
  name: string;
  legalName: string;
  ruc?: string;
  address: string;
  privacyEmail: string;
  website?: string;
  retentionMonths: number;
  updatedAt: Date;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** 10 caracteres al azar (~50 bits): no se pueden adivinar códigos ajenos. */
export function newTrackingCode(): string {
  const bytes = randomBytes(10);
  let out = '';
  for (const b of bytes) out += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return out;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Páginas legales de cada empresa y solicitudes de borrado de sus contactos
 * (HU105). La empresa es la responsable de los datos; Maya, el encargado.
 */
@Injectable()
export class LegalPagesService {
  private readonly logger = new Logger(LegalPagesService.name);

  constructor(
    @InjectModel(Tenant.name) private tenantModel: Model<Tenant>,
    @InjectModel(DataDeletionRequest.name)
    private requestModel: Model<DataDeletionRequest>,
    @InjectModel(Customer.name) private customerModel: Model<Customer>,
    @InjectModel(ContactActivity.name)
    private activityModel: Model<ContactActivity>,
    @InjectModel(Lead.name) private leadModel: Model<Lead>,
    private trash: ConversationTrashService,
    private push: PushService,
    private mail: MailService,
    private config: ConfigService,
  ) {}

  private siteUrl(): string {
    return (
      this.config.get<string>('FRONTEND_URL') || 'http://localhost:4200'
    ).replace(/\/+$/, '');
  }

  urlsFor(slug: string) {
    const base = `${this.siteUrl()}/l/${encodeURIComponent(slug)}`;
    return {
      privacy: `${base}/${LEGAL_PATHS.privacy}`,
      terms: `${base}/${LEGAL_PATHS.terms}`,
      deletion: `${base}/${LEGAL_PATHS.deletion}`,
    };
  }

  // ── Panel de la empresa ────────────────────────────────────────────────

  async getMine(tenantId: string) {
    const t = await this.tenantModel
      .findById(new Types.ObjectId(tenantId))
      .select('slug name email ruc billingInfo legalProfile')
      .lean<Tenant>()
      .exec();
    if (!t) throw new NotFoundException('Empresa no encontrada');
    return {
      slug: t.slug,
      profile: t.legalProfile ?? null,
      urls: this.urlsFor(t.slug),
      // Para rellenar la ficha la primera vez.
      suggested: {
        legalName: t.billingInfo?.legalName || t.name,
        ruc:
          t.ruc ||
          (t.billingInfo?.docType === 'factura'
            ? t.billingInfo.docNumber
            : undefined),
        address: t.billingInfo?.address || '',
        privacyEmail: t.billingInfo?.email || t.email,
      },
    };
  }

  async updateMine(tenantId: string, dto: UpdateLegalProfileDto) {
    const current = await this.tenantModel
      .findById(new Types.ObjectId(tenantId))
      .select('legalProfile')
      .lean<Tenant>()
      .exec();
    if (!current) throw new NotFoundException('Empresa no encontrada');
    if (dto.enabled && !dto.accepted)
      throw new BadRequestException(
        'Para publicar, confirma que revisaste el texto y lo adoptas como tuyo',
      );
    const now = new Date();
    const profile: TenantLegalProfile = {
      legalName: dto.legalName.trim(),
      ...(dto.ruc ? { ruc: dto.ruc } : {}),
      address: dto.address.trim(),
      privacyEmail: dto.privacyEmail.trim().toLowerCase(),
      ...(dto.website ? { website: dto.website.trim() } : {}),
      retentionMonths: dto.retentionMonths,
      enabled: dto.enabled,
      ...(dto.enabled
        ? { acceptedAt: now }
        : current.legalProfile?.acceptedAt
          ? { acceptedAt: current.legalProfile.acceptedAt }
          : {}),
      updatedAt: now,
    };
    await this.tenantModel
      .updateOne(
        { _id: new Types.ObjectId(tenantId) },
        { $set: { legalProfile: profile } },
      )
      .exec();
    return this.getMine(tenantId);
  }

  listRequests(tenantId: string, status?: string) {
    const filter: Record<string, unknown> = {
      tenantId: new Types.ObjectId(tenantId),
    };
    if (status && ['pending', 'done', 'rejected'].includes(status))
      filter.status = status;
    return this.requestModel
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean()
      .exec();
  }

  private async pendingOf(tenantId: string, id: string) {
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException('Solicitud no encontrada');
    const req = await this.requestModel
      .findOne({
        _id: new Types.ObjectId(id),
        tenantId: new Types.ObjectId(tenantId),
      })
      .exec();
    if (!req) throw new NotFoundException('Solicitud no encontrada');
    if (req.status !== 'pending')
      throw new BadRequestException('La solicitud ya fue resuelta');
    return req;
  }

  /** Borra de esta empresa (y solo de ella) todo lo de ese teléfono o correo. */
  async approve(tenantId: string, id: string, actorEmail: string) {
    const req = await this.pendingOf(tenantId, id);
    const tid = new Types.ObjectId(tenantId);

    const or: Record<string, unknown>[] = [];
    if (req.phone) or.push({ phone: req.phone });
    if (req.phoneDigits) {
      // Contactos con el número guardado en otro formato, con o sin código de país.
      const loose = (digits: string) =>
        digits.split('').map(escapeRe).join('\\D*');
      or.push({ phone: { $regex: `^\\D*${loose(req.phoneDigits)}\\D*$` } });
      const national = nationalOf(req.phone, req.phoneDigits);
      if (national && national !== req.phoneDigits)
        or.push({ phone: { $regex: `^\\D*0?${loose(national)}\\D*$` } });
    }
    if (req.email) or.push({ email: req.email });

    let contacts = 0;
    if (or.length) {
      const found = await this.customerModel
        .find({ tenantId: tid, $or: or })
        .select('_id')
        .lean<Array<{ _id: Types.ObjectId }>>()
        .exec();
      const ids = found.map((c) => c._id);
      if (ids.length) {
        await this.activityModel
          .deleteMany({ tenantId: tid, customerId: { $in: ids } })
          .exec();
        await this.leadModel
          .deleteMany({ tenantId: tid, customerId: { $in: ids } })
          .exec();
        await this.customerModel
          .deleteMany({ tenantId: tid, _id: { $in: ids } })
          .exec();
      }
      contacts = ids.length;
    }
    const conversations = await this.trash.purgeContacts(
      tenantId,
      [req.phoneDigits, req.email].filter((x): x is string => !!x),
    );

    req.status = 'done';
    req.resolvedAt = new Date();
    req.resolvedBy = actorEmail;
    req.deleted = { contacts, conversations };
    // Minimización: borrados los datos, la solicitud no guarda a quién eran.
    req.phone = undefined;
    req.phoneDigits = undefined;
    req.email = undefined;
    req.comment = undefined;
    await req.save();
    this.logger.log(
      `Solicitud de borrado resuelta: tenant=${tenantId} id=${id} estado=done contactos=${contacts} conversaciones=${conversations}`,
    );
    return req.toObject();
  }

  async reject(
    tenantId: string,
    id: string,
    reason: string,
    actorEmail: string,
  ) {
    const req = await this.pendingOf(tenantId, id);
    req.status = 'rejected';
    req.reason = reason.trim();
    req.resolvedAt = new Date();
    req.resolvedBy = actorEmail;
    await req.save();
    this.logger.log(
      `Solicitud de borrado resuelta: tenant=${tenantId} id=${id} estado=rejected`,
    );
    return req.toObject();
  }

  // ── Público ────────────────────────────────────────────────────────────

  /** Empresa activa con la ficha publicada, o 404. */
  private async publishedTenant(slug: string) {
    if (!slug || slug.length > 120) throw this.notFound();
    const t = await this.tenantModel
      .findOne({ slug })
      .select('_id slug name isActive legalProfile')
      .lean<Tenant & { _id: Types.ObjectId }>()
      .exec();
    if (!t || t.isActive === false || !t.legalProfile?.enabled)
      throw this.notFound();
    return t as Tenant & {
      _id: Types.ObjectId;
      legalProfile: TenantLegalProfile;
    };
  }

  private notFound() {
    return new NotFoundException('Página no disponible');
  }

  async publicProfile(slug: string): Promise<PublicLegalProfile> {
    const t = await this.publishedTenant(slug);
    const p = t.legalProfile;
    return {
      slug: t.slug,
      name: t.name,
      legalName: p.legalName,
      ...(p.ruc ? { ruc: p.ruc } : {}),
      address: p.address,
      privacyEmail: p.privacyEmail,
      ...(p.website ? { website: p.website } : {}),
      retentionMonths: p.retentionMonths,
      updatedAt: p.updatedAt,
    };
  }

  async createRequest(slug: string, dto: CreateDeletionRequestDto) {
    const t = await this.publishedTenant(slug);
    const phone = dto.phone?.trim() ? normalizePhone(dto.phone) : undefined;
    if (dto.phone?.trim() && !phone)
      throw new BadRequestException('El teléfono no es válido');
    const email = dto.email?.trim().toLowerCase() || undefined;
    if (!phone && !email)
      throw new BadRequestException(
        'Indica el teléfono o el correo con el que te comunicaste',
      );

    let doc: DataDeletionRequest | undefined;
    for (let i = 0; i < 3 && !doc; i++) {
      try {
        doc = await this.requestModel.create({
          tenantId: t._id,
          code: newTrackingCode(),
          ...(phone ? { phone: phone.display, phoneDigits: phone.digits } : {}),
          ...(email ? { email } : {}),
          ...(dto.comment?.trim() ? { comment: dto.comment.trim() } : {}),
          status: 'pending',
        });
      } catch (err) {
        // Choque de código (improbable): se reintenta con otro.
        if ((err as { code?: number }).code !== 11000) throw err;
      }
    }
    if (!doc) throw new Error('No se pudo generar el código de la solicitud');

    const tenantId = String(t._id);
    this.logger.log(
      `Solicitud de borrado creada: tenant=${tenantId} code=${doc.code}`,
    );
    void this.notify(tenantId, t.legalProfile.privacyEmail, t.name);
    return { code: doc.code, status: doc.status };
  }

  /** Aviso a la empresa, sin datos del solicitante. Nunca tumba la solicitud. */
  private async notify(tenantId: string, to: string, name: string) {
    const url = `${this.siteUrl()}/settings/legal`;
    await this.push
      .sendToTenant(
        tenantId,
        {
          title: 'Nueva solicitud de eliminación de datos',
          body: 'Un contacto pidió borrar sus datos. Revísala en Configuración.',
          url: '/settings/legal',
          tag: 'data-deletion',
        },
        { moduleKey: 'settings' },
      )
      .catch(() => 0);
    try {
      await this.mail.sendHtml({
        to,
        subject: 'Nueva solicitud de eliminación de datos',
        html: `<p>Hola, equipo de ${escapeHtml(name)}:</p><p>Un contacto pidió que se borren sus datos desde tu página de eliminación de datos.</p><p>Revísala y resuélvela en Maya CRM: <a href="${url}">${url}</a></p>`,
        text: `Un contacto pidió que se borren sus datos. Revísala en ${url}`,
      });
    } catch (err) {
      this.logger.warn(
        `No se pudo avisar por correo de la solicitud: tenant=${tenantId} ${String(err)}`,
      );
    }
  }

  async requestStatus(slug: string, code: string) {
    const t = await this.publishedTenant(slug);
    const req = await this.requestModel
      .findOne({ tenantId: t._id, code: String(code).toUpperCase() })
      .select('code status createdAt resolvedAt')
      .lean<DataDeletionRequest>()
      .exec();
    if (!req) throw new NotFoundException('Solicitud no encontrada');
    return {
      code: req.code,
      status: req.status,
      createdAt: req.createdAt,
      resolvedAt: req.resolvedAt,
    };
  }
}

/** Número sin código de país, a partir del display `+51 999 888 777`. */
function nationalOf(display?: string, digits?: string): string | undefined {
  const code = display?.match(/^\+(\d+)\s/)?.[1];
  if (!code || !digits?.startsWith(code)) return undefined;
  return digits.slice(code.length) || undefined;
}

function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );
}
