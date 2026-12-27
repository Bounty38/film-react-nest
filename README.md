# FILM!

Публичная версия: [https://film.bounty.best/](https://film.bounty.best/).
API: [https://film.bounty.best/api/afisha/films](https://film.bounty.best/api/afisha/films).

## Установка

### PostgreSQL

Установите PostgreSQL или запустите только базу в Docker из корня проекта (сначала создайте `.env` из `.env.example`):

```
docker compose up -d database
```

При первом запуске с пустым томом PostgreSQL автоматически загружает схему, фильмы и расписание из backend/test. Существующий том сохраняется.

### Бэкенд

Перейдите в папку с исходным кодом бэкенда

`cd backend`

Установите зависимости (точно такие же, как в package-lock.json) помощью команд

`npm ci` или `yarn install --frozen-lockfile`

Создайте `.env` файл из примера `.env.example`, в нём укажите:

* `DATABASE_DRIVER` - тип драйвера СУБД - в нашем случае это `postgres`
* `DATABASE_URL` - адрес PostgreSQL, например `postgres://localhost:5432/films`
* `DATABASE_USERNAME` и `DATABASE_PASSWORD` - логин и пароль пользователя БД.

PostgreSQL должен быть установлен и запущен.

Запустите бэкенд:

`npm run start:debug`

Для проверки отправьте тестовый запрос с помощью Postman или `curl`.

Логи бэкенда пишутся в формате TSKV (`backend/src/logger`). Также есть `DevLogger` и `JsonLogger`.

### Тесты

`cd backend && npm test`

## Деплой

Приложение состоит из сервисов `backend`, `frontend`, `database`, `nginx` и `pgadmin`, которые объединены в одну сеть Docker Compose. Собранный `frontend` кладётся в volume `frontend-dist`, откуда его раздаёт `nginx`; запросы `/api/` и `/content/` nginx проксирует в `backend`.

1. Создайте `.env` из `.env.example` в корне проекта и при необходимости измените значения.
2. Запустите проект:

```
docker compose up -d --build
```

3. Проект доступен на порту 80, pgAdmin — на порту 8080 (логин и пароль из `PGADMIN_DEFAULT_EMAIL` и `PGADMIN_DEFAULT_PASSWORD`).
4. Откройте [FILM!](http://localhost/) и [список фильмов](http://localhost/api/afisha/films). В pgAdmin укажите хост database и порт 5432. Контейнер frontend копирует сборку в общий том и завершается с кодом 0.

Замените учебные пароли в .env. POSTGRES_USER и POSTGRES_PASSWORD должны совпадать с DATABASE_USERNAME и DATABASE_PASSWORD. Имя базы в DATABASE_URL должно совпадать с POSTGRES_DB.

### Разработка и проверки

В frontend выполните npm ci и npm run dev. Для локального API укажите в frontend/.env VITE_API_URL=http://localhost:3000/api/afisha и VITE_CDN_URL=http://localhost:3000/content/afisha. В Docker параметры Vite читаются из корневого .env при сборке.

LOG_FORMAT выбирает dev (консоль Nest), json или tskv (по умолчанию). В Docker параметр читается из корневого .env.

В обеих папках выполните npm run lint и npm run build. В backend дополнительно выполните npm test -- --runInBand и npm run test:e2e -- --runInBand. HTTP-тесты используют тестовый репозиторий и не изменяют PostgreSQL.

### Публикация образов

При push в main workflow .github/workflows/docker-publish.yml собирает backend, frontend и nginx и отправляет их в GHCR с тегами latest и SHA коммита. Для публикации нужны доступные GitHub Actions и право packages:write. При запуске готовых образов через Compose нужны также SQL-файлы из backend/test.

### Интеграционные тесты PostgreSQL

В корне запустите `docker compose up -d database` или используйте локальный PostgreSQL. В `backend/.env` укажите DATABASE_USERNAME, DATABASE_PASSWORD и TEST_PG_PORT (по умолчанию 5432). Пользователю нужны доступ к базе postgres и право CREATEDB.

В папке backend выполните `npm run test:postgres`. Тесты подключаются только к 127.0.0.1, создают отдельную базу со случайным именем, загружают три SQL-файла и удаляют созданную базу после прогона. Проверяются каталог, расписание, одновременное бронирование, несколько билетов в заказе и отмена заказа при конфликте.

### Запуск готовых образов

После публикации образов в GHCR используйте Docker Compose v2.39.4 или совместимую версию. В каталоге с обоими Compose-файлами, .env и backend/test/*.sql выполните:

```sh
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

Эта конфигурация загружает готовые образы, отключает публикацию порта PostgreSQL и по умолчанию не запускает pgAdmin. При недоступности GHCR используйте локальную сборку из раздела выше.

При создании PR из `review-2` в `main` workflow проверяет тесты с PostgreSQL, сборку контейнеров, каталог и SPA через nginx. Публикация образов выполняется только после успешных проверок при push в `main`.
