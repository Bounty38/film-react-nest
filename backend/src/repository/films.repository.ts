import { BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';

import { GetFilmDto } from '../films/dto/films.dto';
import { Films } from '../films/entity/film.entity';
import { CreateOrderDto, OrderedTicketDto } from '../order/dto/order.dto';
import { GetScheduleDTO } from '../schedule/dto/schedule.dto';
import { Schedules } from '../schedule/entity/schedule.entity';

export const REPOSITORY_TOKEN = 'REPOSITORY_TOKEN';

export type ListResponse<Type> = {
  total: number;
  items: Type[];
};

export interface FilmsRepository {
  findAll: () => Promise<ListResponse<GetFilmDto>>;
  findOne: (id: string) => Promise<ListResponse<GetScheduleDTO>>;
  createOrder: (
    order: CreateOrderDto,
  ) => Promise<ListResponse<OrderedTicketDto>>;
}

export class FilmsTypeOrmRepository implements FilmsRepository {
  constructor(
    @InjectRepository(Films)
    private readonly filmsRepository: Repository<Films>,
    private readonly dataSource: DataSource,
  ) {}

  async findOne(id: string): Promise<ListResponse<GetScheduleDTO>> {
    const film = await this.filmsRepository.findOne({
      where: { id },
      relations: { schedule: true },
      order: { schedule: { daytime: 'ASC' } },
    });
    if (film === null) {
      throw new NotFoundException('Film not Found');
    }
    return { total: film.schedule.length, items: film.schedule };
  }

  async findAll(): Promise<ListResponse<GetFilmDto>> {
    const films = await this.filmsRepository.find();

    return { total: films.length, items: films };
  }

  async createOrder({
    tickets,
  }: CreateOrderDto): Promise<ListResponse<OrderedTicketDto>> {
    return this.dataSource.transaction(async (manager) => {
      // Lock all sessions in a stable order even if clients submit tickets in reverse order.
      const schedules = await manager
        .createQueryBuilder(Schedules, 'session')
        .innerJoin('session.film', 'film')
        .addSelect('film.id')
        .where('session.id IN (:...ids)', {
          ids: tickets.map((t) => t.session),
        })
        .orderBy('session.id', 'ASC')
        .setLock('pessimistic_write', undefined, ['session'])
        .getMany();
      const byId = new Map(schedules.map((s) => [s.id, s]));
      const items = tickets.map((ticket) => {
        const { row, seat } = ticket;
        const schedule = byId.get(ticket.session.toLowerCase());
        if (!schedule || schedule.film.id !== ticket.film.toLowerCase())
          throw new NotFoundException('Film not Found');
        const place = `${row}:${seat}`;

        if (schedule.taken.includes(place)) {
          throw new BadRequestException('Место уже занято');
        }

        if (row > schedule.rows || seat > schedule.seats) {
          throw new BadRequestException('Некорректное место');
        }

        schedule.taken.push(place);
        return { ...ticket, id: randomUUID() };
      });
      await manager.save(schedules);
      return { total: items.length, items };
    });
  }
}
