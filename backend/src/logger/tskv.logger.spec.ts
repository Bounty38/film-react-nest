import { TSKVLogger } from './tskv.logger';

describe('TSKVLogger', () => {
  let logger: TSKVLogger;

  beforeEach(() => {
    logger = new TSKVLogger();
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
    it('разделяет поля табуляцией в формате ключ=значение', () => {
      expect(logger.formatMessage('log', 'Hello')).toBe(
        'level=log\tmessage=Hello',
      );
    });

    it('добавляет поле optionalParams, если есть дополнительные параметры', () => {
      expect(logger.formatMessage('log', 'Hello', 'Ctx', 42)).toBe(
        'level=log\tmessage=Hello\toptionalParams=Ctx 42',
      );
    });

    it('преобразует объекты в строку JSON', () => {
      expect(logger.formatMessage('log', { id: 1 })).toBe(
        'level=log\tmessage={"id":1}',
      );
    });

    it('использует текст ошибки для объектов Error', () => {
      expect(logger.formatMessage('error', new Error('Boom'))).toBe(
        'level=error\tmessage=Boom',
      );
    });

    it('экранирует табуляции, переводы строк и обратные слэши в значениях', () => {
      expect(logger.formatMessage('log', 'a\tb\nc\\d')).toBe(
        'level=log\tmessage=a\\tb\\nc\\\\d',
      );
    });

    it('не содержит лишних табуляций и переводов строк внутри записи', () => {
      const record = logger.formatMessage('log', 'a\tb\nc', 'x\ty');

      expect(record.split('\t')).toHaveLength(3);
      expect(record).not.toContain('\n');
    });
  });

  describe('методы логирования', () => {
    it('log пишет запись уровня log через console.log', () => {
      const spy = jest.spyOn(console, 'log').mockImplementation();

      logger.log('msg', 'ctx');

      expect(spy).toHaveBeenCalledWith(
        'level=log\tmessage=msg\toptionalParams=ctx',
      );
    });

    it('error пишет запись уровня error через console.error', () => {
      const spy = jest.spyOn(console, 'error').mockImplementation();

      logger.error('msg');

      expect(spy).toHaveBeenCalledWith('level=error\tmessage=msg');
    });

    it('warn пишет запись уровня warn через console.warn', () => {
      const spy = jest.spyOn(console, 'warn').mockImplementation();

      logger.warn('msg');

      expect(spy).toHaveBeenCalledWith('level=warn\tmessage=msg');
    });

    it('debug пишет запись уровня debug через console.debug', () => {
      const spy = jest.spyOn(console, 'debug').mockImplementation();

      logger.debug('msg');

      expect(spy).toHaveBeenCalledWith('level=debug\tmessage=msg');
    });

    it('verbose пишет запись уровня verbose через console.log', () => {
      const spy = jest.spyOn(console, 'log').mockImplementation();

      logger.verbose('msg');

      expect(spy).toHaveBeenCalledWith('level=verbose\tmessage=msg');
    });

    it('fatal пишет запись уровня fatal через console.error', () => {
      const spy = jest.spyOn(console, 'error').mockImplementation();

      logger.fatal('msg');

      expect(spy).toHaveBeenCalledWith('level=fatal\tmessage=msg');
    });
  });
});
