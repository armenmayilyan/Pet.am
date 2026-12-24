# Pet.am

Единая платформа для владельцев животных, специалистов и компаний, предоставляющих услуги для животных в Армении.

## Структура

| Путь | Назначение |
|---|---|
| `backend/` | Laravel 12, REST API (`/api/v1`), обновления в реальном времени (Reverb) |
| `frontend/` | Vue 3, TypeScript, Vite, Pinia, Tailwind CSS |
| `docs/` | Архитектура, база данных, API, план разработки |
| `scripts/` | Служебные скрипты |

## Требования

- PHP 8.2+ и Composer 2
- Node.js 24 (`nvm use` в корне проекта возьмёт версию из `.nvmrc`)
- MariaDB 10.11+ или MySQL 8

## Первый запуск

```bash
# Backend
cd backend
composer install
cp .env.example .env        # затем задать DB_PASSWORD (буквы, цифры, подчёркивание)
php artisan key:generate
../scripts/create-database.sh   # создаёт базу и пользователя, нужен sudo
php artisan migrate
php artisan db:seed         # демо-посты, комментарии и профили

# Frontend
cd frontend
nvm use
npm install
```

Ключи сервера реального времени (`REVERB_APP_*` в `backend/.env`) создаёт `php artisan reverb:install`.

## Запуск

```bash
scripts/dev.sh              # API, сервер реального времени и сайт; остановка — Ctrl+C
```

Сайт: http://127.0.0.1:5173. По отдельности: `php artisan serve` (порт 8000), `php artisan reverb:start` (порт 8080), `npm run dev` (порт 5173).

## Проверки

```bash
cd backend && php artisan test
cd frontend && npm run type-check && npm run lint && npm run test:unit -- --run && npm run build
```

## Ветки

- `main` — стабильная версия
- `dev` — текущая разработка
