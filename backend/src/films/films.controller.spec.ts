import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FilmsController } from './films.controller';
import { FilmsService } from './films.service';

describe('FilmsController', () => {
  let controller: FilmsController;
  const filmsService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FilmsController],
      providers: [{ provide: FilmsService, useValue: filmsService }],
    }).compile();

    controller = module.get(FilmsController);
  });

  describe('findAll', () => {
    it('возвращает список фильмов, полученный от сервиса', async () => {
      const films = { total: 1, items: [{ id: 'film-1', title: 'Film' }] };
      filmsService.findAll.mockResolvedValue(films);

      await expect(controller.findAll()).resolves.toEqual(films);
      expect(filmsService.findAll).toHaveBeenCalledTimes(1);
    });
  });

  describe('findOne', () => {
    it('запрашивает расписание у сервиса по id фильма и возвращает его', async () => {
      const id = 'd290f1ee-6c54-4b01-90e6-d701748f0851';
      const schedule = { total: 1, items: [{ id: 'session-1' }] };
      filmsService.findOne.mockResolvedValue(schedule);

      await expect(controller.findOne(id)).resolves.toEqual(schedule);
      expect(filmsService.findOne).toHaveBeenCalledWith(id);
    });

    it('пробрасывает ошибку сервиса, если фильм не найден', async () => {
      filmsService.findOne.mockRejectedValue(
        new NotFoundException('Film not Found'),
      );

      await expect(controller.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
