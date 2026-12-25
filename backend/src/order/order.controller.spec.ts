import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CreateOrderDto } from './dto/order.dto';
import { OrderController } from './order.controller';
import { OrderService } from './order.service';

describe('OrderController', () => {
  let controller: OrderController;
  const orderService = {
    create: jest.fn(),
  };
  const order: CreateOrderDto = {
    email: 'user@example.com',
    phone: '+79990000000',
    tickets: [
      {
        film: 'film-1',
        session: 'session-1',
        daytime: '2024-06-28T10:00:53+03:00',
        row: 1,
        seat: 2,
        price: 350,
      },
    ],
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrderController],
      providers: [{ provide: OrderService, useValue: orderService }],
    }).compile();

    controller = module.get(OrderController);
  });

  describe('create', () => {
    it('передаёт заказ в сервис и возвращает купленные билеты', async () => {
      const result = {
        total: 1,
        items: [{ ...order.tickets[0], id: 'ticket-1' }],
      };
      orderService.create.mockResolvedValue(result);

      await expect(controller.create(order)).resolves.toEqual(result);
      expect(orderService.create).toHaveBeenCalledWith(order);
    });

    it('пробрасывает ошибку сервиса, если место уже занято', async () => {
      orderService.create.mockRejectedValue(
        new BadRequestException('Место уже занято'),
      );

      await expect(controller.create(order)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
