import {
  BadRequestException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { WaTemplate } from '../whatsapp-templates/wa-template.schema';
import { WhatsAppTemplatesService } from '../whatsapp-templates/whatsapp-templates.service';
import {
  resolveTemplateSend,
  templateVariableCount,
} from '../whatsapp-templates/template-send';
import { ConversationsService } from './conversations.service';
import type { Conversation } from './conversation.schema';
import { Message } from './message.schema';
import { SendTemplateDto } from './dto/conversation.dto';

/** Plantilla tal como la ve el selector de la bandeja. */
export interface ChatTemplateView {
  _id: string;
  name: string;
  language: string;
  category?: string;
  body: string;
  headerType?: string;
  headerText?: string;
  footer?: string;
  /** Variables `{{n}}` del cuerpo. */
  variables: number;
  /** La cabecera de texto lleva una variable. */
  headerVariable: boolean;
  /** La cabecera lleva un archivo que Maya no tiene: hay que adjuntarlo. */
  needsMedia: boolean;
}

/** Plantilla de la cuenta que no se puede enviar desde el chat, y por qué. */
export interface HiddenTemplate {
  name: string;
  language: string;
  reason: string;
}

export interface ChatTemplates {
  templates: ChatTemplateView[];
  hidden: HiddenTemplate[];
}

const STATUS_REASON: Record<string, string> = {
  PENDING: 'en revisión de Meta',
  IN_APPEAL: 'en apelación ante Meta',
  REJECTED: 'rechazada por Meta',
  PAUSED: 'pausada por Meta',
  DISABLED: 'desactivada por Meta',
};

const FIELDS = {
  variables: 'las variables',
  headerText: 'el texto de la cabecera',
  headerMediaUrl: 'el archivo de la cabecera',
};

/**
 * Plantillas de WhatsApp desde el chat (HU27): las que se pueden enviar por la
 * cuenta del chat y el envío, que reabre la ventana de 24 h.
 */
@Injectable()
export class ConversationTemplatesService {
  constructor(
    @InjectModel(WaTemplate.name) private templateModel: Model<WaTemplate>,
    private conversations: ConversationsService,
    private waTemplates: WhatsAppTemplatesService,
  ) {}

  /** Aprobadas de la cuenta del chat que se pueden mandar sin más datos. */
  async list(id: string, tenantId: string): Promise<ChatTemplateView[]> {
    const conv = await this.conversations.getConversation(id, tenantId);
    if (!(await this.conversations.windowStatus(conv)).applies) return [];
    return (await this.ofAccount(conv)).templates;
  }

  /**
   * Trae de Meta las plantillas de la cuenta del chat. Meta no avisa a Maya
   * cuando aprueba una, así que sin esto la bandeja se queda con la copia vieja.
   */
  async refresh(id: string, tenantId: string): Promise<ChatTemplates> {
    const conv = await this.conversations.getConversation(id, tenantId);
    if (!(await this.conversations.windowStatus(conv)).applies)
      return { templates: [], hidden: [] };
    await this.waTemplates.sync(String(conv.tenantId), String(conv.accountId));
    return this.ofAccount(conv);
  }

  /** Plantillas de la cuenta del chat: las enviables y las que no, con su motivo. */
  private async ofAccount(conv: Conversation): Promise<ChatTemplates> {
    const list = await this.templateModel
      .find({ tenantId: conv.tenantId, accountId: conv.accountId })
      .sort({ name: 1, language: 1 })
      .lean<WaTemplate[]>()
      .exec();
    const hidden = list.flatMap((t) => {
      const reason = this.blockedBy(t);
      return reason ? [{ name: t.name, language: t.language, reason }] : [];
    });
    // Primero las de utilidad: más baratas que las de marketing.
    const templates = list
      .filter((t) => !this.blockedBy(t))
      .sort(
        (a, b) =>
          Number(b.category === 'UTILITY') - Number(a.category === 'UTILITY'),
      )
      .map((t) => ({
        _id: String(t._id),
        name: t.name,
        language: t.language,
        category: t.category,
        body: t.body ?? '',
        headerType: t.headerType,
        headerText: t.headerText,
        footer: t.footer,
        variables: templateVariableCount(t.body),
        headerVariable:
          t.headerType?.toUpperCase() === 'TEXT' &&
          templateVariableCount(t.headerText) > 0,
        needsMedia: this.hasMediaHeader(t) && !t.headerMediaUrl,
      }));
    return { templates, hidden };
  }

  async send(
    id: string,
    tenantId: string,
    userId: string,
    dto: SendTemplateDto,
  ): Promise<Message> {
    const conv = await this.conversations.getConversation(id, tenantId);
    if (!(await this.conversations.windowStatus(conv)).applies)
      throw new BadRequestException(
        'Las plantillas solo se envían por WhatsApp Cloud API.',
      );
    const template = Types.ObjectId.isValid(dto.templateId)
      ? await this.templateModel
          .findOne({
            _id: new Types.ObjectId(dto.templateId),
            tenantId: conv.tenantId,
            accountId: conv.accountId,
          })
          .exec()
      : null;
    if (!template || this.unsupported(template))
      throw new UnprocessableEntityException(
        'Esa plantilla no existe en la cuenta de WhatsApp de este chat.',
      );
    const resolved = resolveTemplateSend(
      template,
      {
        variables: dto.variables,
        headerText: dto.headerText,
        headerMediaUrl: dto.headerMediaUrl,
      },
      FIELDS,
    );
    return this.conversations.sendTemplateMessage(
      id,
      tenantId,
      userId,
      resolved,
      dto.clientId,
    );
  }

  /** Motivo por el que no se puede enviar ahora; `undefined` si se puede. */
  private blockedBy(t: WaTemplate): string | undefined {
    if (t.status !== 'APPROVED')
      return STATUS_REASON[t.status] ?? 'no está aprobada por Meta';
    return this.unsupported(t);
  }

  /** Lo que el chat no sabe rellenar, esté aprobada o no. */
  private unsupported(t: {
    category?: string;
    headerType?: string;
  }): string | undefined {
    // Lleva un código y un botón que no se rellenan aquí.
    if (t.category === 'AUTHENTICATION')
      return 'es de autenticación y no se envía desde el chat';
    const format = t.headerType?.toUpperCase();
    if (format && format !== 'TEXT' && !this.hasMediaHeader(t))
      return 'su cabecera no se puede enviar desde el chat';
    return undefined;
  }

  private hasMediaHeader(t: { headerType?: string }): boolean {
    return ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(
      t.headerType?.toUpperCase() ?? '',
    );
  }
}
