import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ProspectSearch } from './prospect-search.schema';
import {
  MAX_INTERVAL_MINUTES,
  MIN_INTERVAL_MINUTES,
  ProspectSchedule,
  intervalMinutes,
  type EveryUnit,
} from './prospect-schedule.schema';
import { CreateScheduleDto, UpdateScheduleDto } from './dto/prospecting.dto';
import { Tenant } from '../tenants/tenant.schema';

/** Programaciones por empresa: evita que una cuenta llene la cola. */
export const MAX_SCHEDULES_PER_TENANT = 10;
/** Fallas seguidas tras las que la programación se pausa sola. */
export const MAX_CONSECUTIVE_FAILURES = 3;
/** Ejecuciones seguidas sin empresas nuevas tras las que se pausa: ya no rinde. */
export const MAX_CONSECUTIVE_EMPTY = 3;
/** Programaciones que se lanzan por pasada del worker. */
const MAX_PER_SWEEP = 5;
/** Margen del reclamo: si el proceso muere, otra instancia la retoma. */
const CLAIM_MS = 5 * 60_000;

/** Prospección programada (HU108): CRUD y lanzamiento de las ejecuciones. */
@Injectable()
export class ProspectingSchedulesService {
  private readonly logger = new Logger(ProspectingSchedulesService.name);

  constructor(
    @InjectModel(ProspectSchedule.name)
    private scheduleModel: Model<ProspectSchedule>,
    @InjectModel(ProspectSearch.name)
    private searchModel: Model<ProspectSearch>,
    @InjectModel(Tenant.name) private tenantModel: Model<Tenant>,
  ) {}

  private oid(id: string): Types.ObjectId {
    if (!Types.ObjectId.isValid(id))
      throw new BadRequestException('Identificador inválido');
    return new Types.ObjectId(id);
  }

  private interval(value: number, unit: EveryUnit): number {
    const minutes = intervalMinutes(value, unit);
    if (minutes < MIN_INTERVAL_MINUTES || minutes > MAX_INTERVAL_MINUTES)
      throw new BadRequestException(
        'El intervalo debe estar entre 1 hora y 12 semanas',
      );
    return minutes;
  }

  private capReached(schedule: ProspectSchedule): boolean {
    return (
      schedule.maxCostUsd != null &&
      schedule.totalCostUsd >= schedule.maxCostUsd
    );
  }

  private capMessage(schedule: ProspectSchedule): string {
    return `Se alcanzó el tope de gasto (US$ ${schedule.maxCostUsd})`;
  }

  list(tenantId: string) {
    return this.scheduleModel
      .find({ tenantId: this.oid(tenantId) })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
  }

  async create(tenantId: string, userId: string, dto: CreateScheduleDto) {
    const tid = this.oid(tenantId);
    if (!dto.name?.trim())
      throw new BadRequestException('Ponle un nombre a la programación');
    if (!dto.services?.trim())
      throw new BadRequestException('Describe los servicios que ofreces');
    const minutes = this.interval(dto.everyValue, dto.everyUnit);
    const count = await this.scheduleModel
      .countDocuments({ tenantId: tid })
      .exec();
    if (count >= MAX_SCHEDULES_PER_TENANT)
      throw new BadRequestException(
        `Puedes tener hasta ${MAX_SCHEDULES_PER_TENANT} programaciones`,
      );
    return this.scheduleModel.create({
      tenantId: tid,
      createdBy: this.oid(userId),
      name: dto.name.trim(),
      services: dto.services.trim(),
      idealCustomer: dto.idealCustomer?.trim() ?? '',
      location: dto.location?.trim() ?? '',
      geo: dto.geo ?? undefined,
      industries: (dto.industries ?? []).map((i) => i.trim()).filter(Boolean),
      channels: dto.channels ?? [],
      instructions: dto.instructions?.trim() ?? '',
      source: dto.source ?? 'auto',
      maxResults: dto.maxResults ?? 20,
      everyValue: dto.everyValue,
      everyUnit: dto.everyUnit,
      intervalMinutes: minutes,
      maxCostUsd: dto.maxCostUsd ?? undefined,
      active: dto.active ?? true,
      // La primera ejecución sale en la siguiente pasada del worker.
      nextRunAt: new Date(),
    });
  }

  async update(id: string, tenantId: string, dto: UpdateScheduleDto) {
    const schedule = await this.scheduleModel
      .findOne({ _id: this.oid(id), tenantId: this.oid(tenantId) })
      .exec();
    if (!schedule) throw new NotFoundException('Programación no encontrada');

    if (dto.name !== undefined) {
      if (!dto.name.trim())
        throw new BadRequestException('Ponle un nombre a la programación');
      schedule.name = dto.name.trim();
    }
    if (dto.services !== undefined) {
      if (!dto.services.trim())
        throw new BadRequestException('Describe los servicios que ofreces');
      schedule.services = dto.services.trim();
    }
    if (dto.idealCustomer !== undefined)
      schedule.idealCustomer = dto.idealCustomer.trim();
    if (dto.location !== undefined) schedule.location = dto.location.trim();
    if (dto.geo !== undefined) schedule.geo = dto.geo ?? undefined;
    if (dto.industries !== undefined)
      schedule.industries = dto.industries.map((i) => i.trim()).filter(Boolean);
    if (dto.channels !== undefined) schedule.channels = dto.channels;
    if (dto.instructions !== undefined)
      schedule.instructions = dto.instructions.trim();
    if (dto.source !== undefined) schedule.source = dto.source;
    if (dto.maxResults !== undefined) schedule.maxResults = dto.maxResults;
    if (dto.maxCostUsd !== undefined)
      schedule.maxCostUsd = dto.maxCostUsd ?? undefined;

    const value = dto.everyValue ?? schedule.everyValue;
    const unit = dto.everyUnit ?? schedule.everyUnit;
    // Solo un cambio real de ritmo mueve el calendario.
    if (value !== schedule.everyValue || unit !== schedule.everyUnit) {
      const minutes = this.interval(value, unit);
      schedule.everyValue = value;
      schedule.everyUnit = unit;
      schedule.intervalMinutes = minutes;
      // El nuevo ritmo cuenta desde la última ejecución.
      schedule.nextRunAt = new Date(
        (schedule.lastRunAt?.getTime() ?? Date.now()) + minutes * 60_000,
      );
    }
    if (dto.active !== undefined && dto.active !== schedule.active) {
      schedule.active = dto.active;
      if (dto.active) {
        // Al reanudar se olvida el motivo de la pausa y no se acumulan atrasos.
        schedule.lastError = undefined;
        schedule.consecutiveFailures = 0;
        schedule.consecutiveEmpty = 0;
        if (schedule.nextRunAt.getTime() < Date.now())
          schedule.nextRunAt = new Date();
      }
    }
    return schedule.save();
  }

  async remove(id: string, tenantId: string) {
    const res = await this.scheduleModel
      .deleteOne({ _id: this.oid(id), tenantId: this.oid(tenantId) })
      .exec();
    if (!res.deletedCount)
      throw new NotFoundException('Programación no encontrada');
    // Las búsquedas que lanzó se conservan, ya sin programación.
    await this.searchModel
      .updateMany(
        { tenantId: this.oid(tenantId), scheduleId: this.oid(id) },
        { $unset: { scheduleId: 1 } },
      )
      .exec();
    return { deleted: true };
  }

  /** "Ejecutar ahora": lanza la búsqueda sin mover el calendario. */
  async runNow(id: string, tenantId: string) {
    const schedule = await this.scheduleModel
      .findOne({ _id: this.oid(id), tenantId: this.oid(tenantId) })
      .exec();
    if (!schedule) throw new NotFoundException('Programación no encontrada');
    // El tope de gasto manda también sobre la ejecución manual.
    if (this.capReached(schedule))
      throw new BadRequestException(
        `${this.capMessage(schedule)}. Súbelo para volver a ejecutarla.`,
      );
    const search = await this.spawn(schedule);
    if (!search)
      throw new BadRequestException(
        'La ejecución anterior todavía está buscando',
      );
    return search;
  }

  /** Lanza las programaciones vencidas. Lo llama el worker en cada pasada. */
  async runDue(now = new Date()): Promise<number> {
    let launched = 0;
    for (let i = 0; i < MAX_PER_SWEEP; i++) {
      // Reclamo atómico: dos instancias no lanzan la misma ejecución.
      const schedule = await this.scheduleModel
        .findOneAndUpdate(
          { active: true, nextRunAt: { $lte: now } },
          { $set: { nextRunAt: new Date(now.getTime() + CLAIM_MS) } },
          { sort: { nextRunAt: 1 }, new: true },
        )
        .exec();
      if (!schedule) break;
      try {
        if (this.capReached(schedule)) {
          await this.scheduleModel
            .updateOne(
              { _id: schedule._id },
              { $set: { active: false, lastError: this.capMessage(schedule) } },
            )
            .exec();
          continue;
        }
        await this.scheduleModel
          .updateOne(
            { _id: schedule._id },
            {
              $set: {
                nextRunAt: new Date(
                  now.getTime() + schedule.intervalMinutes * 60_000,
                ),
              },
            },
          )
          .exec();
        // Empresa suspendida o dada de baja: no se gasta en su nombre.
        const tenant = await this.tenantModel
          .findById(schedule.tenantId)
          .select('isActive')
          .lean()
          .exec();
        if (!tenant || tenant.isActive === false) continue;
        if (await this.spawn(schedule, now)) launched++;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.error(
          `Programación ${String(schedule._id)} no se pudo lanzar: ${message}`,
        );
        // No lanzar también cuenta como falla: queda a la vista y pausa a la tercera.
        await this.recordFailure(
          schedule._id,
          `No se pudo lanzar: ${message}`,
        ).catch(() => undefined);
      }
    }
    return launched;
  }

  /** Crea la búsqueda de una ejecución; `null` si la anterior sigue en curso. */
  private async spawn(
    schedule: ProspectSchedule,
    now = new Date(),
  ): Promise<ProspectSearch | null> {
    const busy = await this.searchModel
      .exists({ scheduleId: schedule._id, status: 'searching' })
      .exec();
    if (busy) return null;
    let search: ProspectSearch;
    try {
      search = await this.createSearch(schedule, now);
    } catch (err) {
      // Índice único parcial: otra petición la lanzó en el mismo instante.
      if ((err as { code?: number })?.code === 11000) return null;
      throw err;
    }
    await this.scheduleModel
      .updateOne(
        { _id: schedule._id },
        {
          $set: { lastRunAt: now, lastSearchId: search._id },
          $inc: { runs: 1 },
        },
      )
      .exec();
    return search;
  }

  private createSearch(schedule: ProspectSchedule, now: Date) {
    return this.searchModel.create({
      tenantId: schedule.tenantId,
      createdBy: schedule.createdBy,
      scheduleId: schedule._id,
      name: `${schedule.name} · ${now.toISOString().slice(0, 10)}`,
      services: schedule.services,
      idealCustomer: schedule.idealCustomer,
      location: schedule.location,
      geo: schedule.geo,
      industries: schedule.industries,
      channels: schedule.channels,
      instructions: schedule.instructions,
      source: schedule.source,
      maxResults: schedule.maxResults,
      status: 'searching',
      progress: 'En cola…',
    });
  }

  /** Suma el costo de una ejecución, termine bien o mal (HU107). */
  async addCost(scheduleId: Types.ObjectId, costUsd: number): Promise<void> {
    if (!costUsd) return;
    await this.scheduleModel
      .updateOne({ _id: scheduleId }, { $inc: { totalCostUsd: costUsd } })
      .exec();
    // Tope alcanzado: se pausa ya, sin esperar al siguiente vencimiento.
    await this.scheduleModel
      .updateOne(
        {
          _id: scheduleId,
          active: true,
          maxCostUsd: { $ne: null },
          $expr: { $gte: ['$totalCostUsd', '$maxCostUsd'] },
        },
        { $set: { active: false, lastError: 'Se alcanzó el tope de gasto' } },
      )
      .exec();
  }

  /**
   * La ejecución terminó bien: suma encontrados y olvida las fallas. Si lleva
   * varias seguidas sin empresas nuevas se pausa: seguir solo gastaría.
   */
  async recordSuccess(scheduleId: Types.ObjectId, found: number) {
    await this.scheduleModel
      .updateOne(
        { _id: scheduleId },
        {
          $inc: found ? { totalFound: found } : { consecutiveEmpty: 1 },
          $set: found
            ? { consecutiveFailures: 0, consecutiveEmpty: 0 }
            : { consecutiveFailures: 0 },
          $unset: { lastError: 1 },
        },
      )
      .exec();
    if (found) return;
    await this.scheduleModel
      .updateOne(
        {
          _id: scheduleId,
          active: true,
          consecutiveEmpty: { $gte: MAX_CONSECUTIVE_EMPTY },
        },
        {
          $set: {
            active: false,
            lastError: `Pausada: ${MAX_CONSECUTIVE_EMPTY} ejecuciones seguidas sin empresas nuevas. Amplía la zona o cambia las indicaciones.`,
          },
        },
      )
      .exec();
  }

  /** La ejecución falló del todo: a la tercera seguida se pausa. */
  async recordFailure(scheduleId: Types.ObjectId, error: string) {
    const schedule = await this.scheduleModel
      .findOneAndUpdate(
        { _id: scheduleId },
        { $inc: { consecutiveFailures: 1 }, $set: { lastError: error } },
        { new: true },
      )
      .exec();
    if (schedule && schedule.consecutiveFailures >= MAX_CONSECUTIVE_FAILURES)
      await this.scheduleModel
        .updateOne(
          { _id: scheduleId },
          {
            $set: {
              active: false,
              lastError: `Pausada tras ${MAX_CONSECUTIVE_FAILURES} fallas seguidas: ${error}`,
            },
          },
        )
        .exec();
  }
}
