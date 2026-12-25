import { JsonLogger } from './json.logger';

describe('JsonLogger', () => {
  let logger: JsonLogger;

  beforeEach(() => {
    logger = new JsonLogger();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('formatMessage', () => {
    it('handles circular messages without breaking the record', () => {
      const obj: Record<string, unknown> = {};
      obj.self = obj;
      const line = logger.formatMessage('warn', obj);
      expect(line).toContain('[Unserializable]');
      expect(line).toContain('warn');
    });
    it('retains the error name and message', () => {
      const line = logger.formatMessage('error', new Error('failed'));
      expect(JSON.parse(line).message).toMatchObject({
        name: 'Error',
        message: 'failed',
      });
    });
    it('возвращает JSON с уровнем, сообщением и пустым списком параметров', () => {
      const result = logger.formatMessage('log', 'Hello');

      expect(JSON.parse(result)).toEqual({
        level: 'log',
        message: 'Hello',
        optionalParams: [],
      });
    });

    it('кладёт дополнительные параметры в массив optionalParams', () => {
      const result = logger.formatMessage('log', 'Hello', 'Ctx', 42, {
        a: 1,
      });

      expect(JSON.parse(result)).toEqual({
        level: 'log',
        message: 'Hello',
        optionalParams: ['Ctx', 42, { a: 1 }],
      });
    });

    it('сохраняет не строковое сообщение как есть', () => {
      const result = logger.formatMessage('log', { id: 1 });

      expect(JSON.parse(result).message).toEqual({ id: 1 });
    });
  });

  describe('методы логирования', () => {
    it('log пишет запись уровня log через console.log', () => {
      const spy = jest.spyOn(console, 'log').mockImplementation();

      logger.log('msg', 'ctx');

      expect(spy).toHaveBeenCalledWith(
        '{"level":"log","message":"msg","optionalParams":["ctx"]}',
      );
    });

    it('error пишет запись уровня error через console.error', () => {
      const spy = jest.spyOn(console, 'error').mockImplementation();

      logger.error('msg');

      expect(spy).toHaveBeenCalledWith(
        '{"level":"error","message":"msg","optionalParams":[]}',
      );
    });

    it('warn пишет запись уровня warn через console.warn', () => {
      const spy = jest.spyOn(console, 'warn').mockImplementation();

      logger.warn('msg');

      expect(spy).toHaveBeenCalledWith(
        '{"level":"warn","message":"msg","optionalParams":[]}',
      );
    });

    it('debug пишет запись уровня debug через console.debug', () => {
      const spy = jest.spyOn(console, 'debug').mockImplementation();

      logger.debug('msg');

      expect(spy).toHaveBeenCalledWith(
        '{"level":"debug","message":"msg","optionalParams":[]}',
      );
    });

    it('verbose пишет запись уровня verbose через console.log', () => {
      const spy = jest.spyOn(console, 'log').mockImplementation();

      logger.verbose('msg');

      expect(spy).toHaveBeenCalledWith(
        '{"level":"verbose","message":"msg","optionalParams":[]}',
      );
    });

    it('fatal пишет запись уровня fatal через console.error', () => {
      const spy = jest.spyOn(console, 'error').mockImplementation();

      logger.fatal('msg');

      expect(spy).toHaveBeenCalledWith(
        '{"level":"fatal","message":"msg","optionalParams":[]}',
      );
    });
  });
});
