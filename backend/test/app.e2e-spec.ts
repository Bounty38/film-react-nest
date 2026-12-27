import {
  BadRequestException,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { FilmsController } from '../src/films/films.controller';
import { FilmsService } from '../src/films/films.service';
import { OrderController } from '../src/order/order.controller';
import { OrderService } from '../src/order/order.service';
import { REPOSITORY_TOKEN } from '../src/repository/films.repository';

describe('Afisha HTTP API', () => {
  let app: INestApplication;
  const repo = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    createOrder: jest.fn(),
  };
  const ticket = {
    film: 'd290f1ee-6c54-4b01-90e6-d701748f0851',
    session: '95ab4a20-9555-4a06-bfac-184b8c53fe70',
    daytime: '2024-06-28T10:00:53+03:00',
    row: 1,
    seat: 1,
    price: 0,
  };
  const order = {
    email: 'user@example.com',
    phone: '+79990000000',
    tickets: [ticket],
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [FilmsController, OrderController],
      providers: [
        FilmsService,
        OrderService,
        { provide: REPOSITORY_TOKEN, useValue: repo },
      ],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/afisha');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });
  beforeEach(() => {
    jest.resetAllMocks();
  });
  afterAll(() => app.close());
  it('returns an empty catalogue', async () => {
    const empty = { total: 0, items: [] };
    repo.findAll.mockResolvedValue(empty);
    await request(app.getHttpServer())
      .get('/api/afisha/films')
      .expect(200, empty);
  });
  it('rejects invalid film IDs before searching', async () => {
    await request(app.getHttpServer())
      .get('/api/afisha/films/bad/schedule')
      .expect(400);
    expect(repo.findOne).not.toHaveBeenCalled();
  });
  it.each([
    { reason: 'empty basket', tickets: [] },
    { reason: 'zero seat', tickets: [{ ...ticket, seat: 0 }] },
    { reason: 'fractional row', tickets: [{ ...ticket, row: 1.5 }] },
    { reason: 'negative price', tickets: [{ ...ticket, price: -1 }] },
  ])('rejects invalid tickets: $reason', async ({ tickets }) => {
    const response = await request(app.getHttpServer())
      .post('/api/afisha/order')
      .send({ ...order, tickets })
      .expect(400);
    expect(response.body.error).toEqual(
      expect.arrayContaining([expect.any(String)]),
    );
    expect(repo.createOrder).not.toHaveBeenCalled();
  });
  it('returns the occupied seat error in the client format', async () => {
    repo.createOrder.mockRejectedValue(new BadRequestException('Seat taken'));
    await request(app.getHttpServer())
      .post('/api/afisha/order')
      .send(order)
      .expect(400, { error: 'Seat taken' });
  });
  it('accepts a free ticket in the first seat and strips unknown fields', async () => {
    const result = { total: 1, items: [{ ...ticket, id: 'ticket' }] };
    repo.createOrder.mockResolvedValue(result);
    await request(app.getHttpServer())
      .post('/api/afisha/order')
      .send({ ...order, extra: true, tickets: [{ ...ticket, extra: true }] })
      .expect(200, result);
    expect(repo.createOrder).toHaveBeenCalledWith(order);
  });
});
