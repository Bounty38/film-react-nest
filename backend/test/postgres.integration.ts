import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { CONFIG } from '../src/app.config.provider';
import { TicketDto } from '../src/order/dto/order.dto';
import { ScheduleResponseDto } from '../src/schedule/dto/schedule.dto';

jest.setTimeout(30000);

describe('Afisha with PostgreSQL', () => {
  const dbname = 'film_test_' + randomUUID().replaceAll('-', '');
  let admin: DataSource;
  let created = false;
  let app: INestApplication;
  const ticket: TicketDto = {
    film: '0e33c7f6-27a7-4aa0-8e61-65d7e5effecf',
    session: 'f2e429b0-685d-41f8-a8cd-1d8cb63b99ce',
    daytime: '2024-06-28T10:00:53+03:00',
    row: 1,
    seat: 1,
    price: 350,
  };
  const second = {
    ...ticket,
    session: '5beec101-acbb-4158-adc6-d855716b44a8',
    daytime: '2024-06-28T14:00:53+03:00',
  };
  const book = (...tickets: TicketDto[]) =>
    request(app.getHttpServer())
      .post('/api/afisha/order')
      .send({ email: 'user@example.com', phone: '+79990000000', tickets });
  async function schedule() {
    const { body } = await request(app.getHttpServer())
      .get('/api/afisha/films/' + ticket.film + '/schedule')
      .expect(200);
    const result: ScheduleResponseDto = body;
    return result.items;
  }
  beforeAll(async () => {
    const database = {
      driver: 'postgres',
      host: '127.0.0.1',
      port: Number(process.env.TEST_PG_PORT ?? 5432),
      username: process.env.DATABASE_USERNAME,
      password: process.env.DATABASE_PASSWORD,
      dbname,
    };
    admin = new DataSource({
      type: 'postgres',
      host: database.host,
      port: database.port,
      username: database.username,
      password: database.password,
      database: 'postgres',
    });
    await admin.initialize();
    await admin.query('CREATE DATABASE ' + dbname);
    created = true;
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CONFIG)
      .useValue({ database })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/afisha');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
    const db = app.get(DataSource);
    for (const file of [
      'prac.init.sql',
      'prac.films.sql',
      'prac.shedules.sql',
    ]) {
      await db.query(await readFile(join(__dirname, file), 'utf8'));
    }
  });
  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      if (admin?.isInitialized) {
        try {
          if (created) await admin.query('DROP DATABASE ' + dbname);
        } finally {
          await admin.destroy();
        }
      }
    }
  });
  it('returns seeded films and orders sessions by time', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/api/afisha/films')
      .expect(200);
    expect(body.items).toContainEqual(
      expect.objectContaining({ id: ticket.film }),
    );
    expect(body.total).toBe(body.items.length);
    const times = (await schedule()).map((s) => s.daytime);
    expect(times.length).toBeGreaterThan(1);
    expect(times).toEqual([...times].sort());
  });
  it('sells the same seat only once under concurrent requests', async () => {
    // Keep the first write in flight while the second request reads the seat.
    const db = app.get(DataSource);
    await db.query(`CREATE FUNCTION delay_booking() RETURNS trigger LANGUAGE plpgsql AS $func$
 BEGIN PERFORM pg_sleep(0.25); RETURN NEW; END; $func$;
 CREATE TRIGGER slow_booking BEFORE UPDATE ON schedules FOR EACH ROW EXECUTE FUNCTION delay_booking();`);
    const responses = await Promise.all([book(ticket), book(ticket)]).finally(
      () => db.query('DROP TRIGGER slow_booking ON schedules'),
    );
    expect(responses.map((r) => r.status).sort()).toEqual([200, 400]);
    const session = (await schedule()).find((s) => s.id === ticket.session);
    expect(session.taken.filter((p) => p === '1:1')).toHaveLength(1);
  });
  it('rolls back all sessions when a seat occurs twice', async () => {
    const a = { ...ticket, seat: 2 },
      b = { ...second, seat: 2 };
    await book(a, b, a).expect(400);
    for (const id of [a.session, b.session])
      expect((await schedule()).find((s) => s.id === id).taken).not.toContain(
        '1:2',
      );
  });
  it('retains ticket order and assigns unique UUIDs across sessions', async () => {
    const a = { ...ticket, seat: 3 },
      b = { ...second, seat: 3 };
    const { body } = await book(a, b).expect(200);
    expect(body).toMatchObject({ total: 2, items: [a, b] });
    for (const item of body.items)
      expect(item.id).toMatch(
        /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
      );
    expect(body.items[0].id).not.toBe(body.items[1].id);
  });
  it('preserves both seats when booking one session in a single order', async () => {
    await book({ ...ticket, seat: 4 }, { ...ticket, seat: 5 }).expect(200);
    const session = (await schedule()).find((s) => s.id === ticket.session);
    expect(session.taken).toEqual(expect.arrayContaining(['1:4', '1:5']));
  });
  it('rejects seats outside the hall', async () => {
    await book({ ...ticket, seat: 11 }).expect(400);
  });
  it('rejects a film ID that does not match the session', async () => {
    await book({ ...ticket, film: randomUUID() }).expect(404);
  });
});
