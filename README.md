# WebCodex — корпоративная образовательная платформа

Образовательная платформа для подготовки и повышения квалификации разработчиков по внутренней программе компании. Включает каталог учебных материалов, тестирование, отслеживание прогресса, персонализацию по уровню знаний, практические задания с редактором кода, изолированную проверку решений и ИИ-наставника.

## Технологии

| Backend | Назначение |
| --- | --- |
| Node.js + TypeScript | Серверная среда |
| Fastify | HTTP API |
| PostgreSQL 15+ | Реляционная БД |
| TypeORM | Работа с БД |
| Better Auth | Авторизация пользователей |
| Яндекс OAuth | Социальный вход |
| TypeBox | Валидация схем |
| `@fastify/cors` | CORS-политика |
| `@fastify/helmet` | HTTP-заголовки безопасности |
| `@fastify/rate-limit` | Ограничение запросов |
| Swagger / Swagger UI | Документация API |
| Git + GitHub | Хранение контента |
| `fast-glob`, `gray-matter` | Импорт Markdown |
| unified / remark | Разбор Markdown |
| PostgreSQL FTS / `pg_trgm` | Полнотекстовый поиск |
| GigaChat API | ИИ-наставник |
| E2B + Playwright | Изолированная проверка |

| Frontend | Назначение |
| --- | --- |
| React + TypeScript | Пользовательский интерфейс |
| Vite | Сборка приложения |
| React Router | Маршрутизация страниц |
| TanStack Query | Серверное состояние |
| Radix UI | UI-примитивы |
| Sandpack | Редактор и предпросмотр |
| React Markdown / remark | Отображение Markdown |
| PostCSS | Проверка CSS (прототип) |
| SVG | Дорожная карта |
| CSS | Оформление интерфейса |

Для установки зависимостей используется **npm**. Набор конкретных пакетов и их версии определяются `package-lock.json` в каждом приложении.

## 1. Требования

- **Node.js 22+** и npm (рекомендуемая среда разработки; точную минимальную версию сверить с `engines` в `package.json`).
- **PostgreSQL 15+** и клиент `psql` либо pgAdmin.
- Git, доступ к репозиторию с учебным Markdown-контентом.
- API-учётные данные Яндекс OAuth для авторизации.
- Для ИИ — действующий **Authorization Key GigaChat API**.
- Для защищённого зачёта практических заданий — API-ключ **E2B** и настроенный шаблон с Playwright/Chromium.

Windows: команды ниже рассчитаны на **PowerShell**. Пример расположения проекта:

```text
project/
├── backend/
│   ├── src/
│   ├── sql/                       # миграции, если скопированы в проект
│   ├── .env                       # создать локально, не коммитить
│   ├── package.json
│   └── package-lock.json
├── frontend/
│   ├── src/
│   ├── package.json
│   └── package-lock.json
├── academy-content/              # рабочая Git-копия для редактирования
└── academy-content-runtime/      # Git-копия для чтения backend
```

Две Git-копии содержат один и тот же контент-репозиторий, но имеют **разные назначения**. Не указывайте backend на локальную рабочую копию, в которой есть незакоммиченные правки.

## 2. Установка npm-зависимостей

Откройте PowerShell из каталога `project`:

```powershell
cd .\backend
npm ci

cd ..\frontend
npm ci
```

`npm ci` использует зафиксированные версии из `package-lock.json`. Если проект не содержит lockfile, сначала необходимо восстановить его через `npm install` и сохранить в Git.

> Не устанавливайте заново все упоминаемые ниже пакеты по отдельности: большинство уже включено в зависимости проекта. Применяйте `npm install <package>` только при реально отсутствующей зависимости.

## 3. PostgreSQL: создание базы данных

1. Запустите службу PostgreSQL.
2. Создайте отдельного пользователя и БД, например `webcodex` (имена условные):

```sql
CREATE ROLE webcodex WITH LOGIN PASSWORD 'CHANGE_ME_TO_A_STRONG_PASSWORD';
CREATE DATABASE webcodex_db OWNER webcodex ENCODING 'UTF8';
```

Команды выше выполняются с правами администратора PostgreSQL (например, в Query Tool pgAdmin, подключённом к базе `postgres`).

3. Укажите реквизиты подключения в `backend/.env` **в формате, который ожидает `src/config/env.ts` и `src/db/data-source.ts`**. В конкретном проекте это может быть единый `DATABASE_URL` либо набор `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`. Не добавляйте второй, неиспользуемый вариант конфигурации без проверки исходников.
4. Убедитесь, что приложение подключается **к той же БД**, в которой выполняются миграции.

### 3.1. При первой установке на пустой БД

Исходная прикладная схема находится в `\backend\src\db\webcodex_schema.sql` (в предоставленном варианте рассчитана на PostgreSQL 15+). Её выполняют **один раз на пустой базе**:

```powershell
# Из каталога, где реально находится webcodex_schema.sql:
psql -h localhost -p 5432 -U webcodex -d webcodex_db -v ON_ERROR_STOP=1 -f ".\webcodex_schema.sql"
```

**Не выполняйте исходную схему повторно на рабочей БД.** В неё входят таблицы каталога, тестов, попыток, прогресса, избранного и прикладная таблица `users`.

### 3.2. Таблицы Better Auth

Прикладная таблица `users` **не заменяет** служебные таблицы Better Auth (`user`, `session`, `account`, `verification` и т. п.). Их необходимо подготовить отдельно в БД, указанной в конфигурации Better Auth.

Если используется встроенный адаптер Better Auth/Kysely, схема может применяться через его CLI, после проверки конфигурации:

```powershell
cd .\backend
npx auth@latest migrate --config ./src/modules/auth/auth.ts
```

**Проверьте путь `--config` и тип адаптера в текущем проекте.** Для адаптеров с миграциями TypeORM/другой ORM используйте их миграции вместо этой команды. Если приложение уже запускалось и таблицы созданы, повторное создание схемы не требуется. Документация: https://better-auth.com/docs/concepts/database .

## 4. Учебный контент и GitHub

Статьи хранятся как Markdown-файлы в отдельном Git-репозитории, обычно по структуре:

```text
articles/<volume>/<section>/<chapter>/.../<article>.md
```

Идентификаторы статей и другая метаинформация хранятся во frontmatter. PostgreSQL используется для каталога и индекса поиска, а **Git-репозиторий является источником содержимого**.

После подготовки БД и контента из папки `backend`:

```powershell
npm run sync:articles
```

Команда синхронизирует Markdown-метаданные/поисковые данные с PostgreSQL. Перед её запуском убедитесь, что `academy-content-runtime` содержит нужные статьи: неверный либо пустой каталог способен повредить актуальность индекса при недостаточной защите синхронизатора.

Для приватного GitHub-репозитория настройте доступ Git (SSH или Git Credential Manager), а необходимые GitHub-токены — только на сервере. Не включайте токены в README или frontend `.env`.

## 5. Конфигурация backend

Создайте `backend/.env` на основе существующего `.env.example` (если он есть). Ниже — **пример перечня**, а не гарантированно полный контракт `config/env.ts`:

```dotenv
NODE_ENV=development
HOST=127.0.0.1
PORT=5000

DATABASE_URL=postgresql://webcodex:YOUR_PASSWORD@localhost:5432/webcodex_db

CORS_ORIGIN=http://localhost:5173

CONTENT_ROOT=../academy-content-runtime
GITHUB_CONTENT_BRANCH=master
GITHUB_CONTENT_OWNER=YOUR_USERNAME_GITHUB
GITHUB_CONTENT_REPO=YOUR_GITHUB_REPOSITORY
GITHUB_CONTENT_TOKEN=YOUR_GITHUB_CONTENT_TOKEN

BETTER_AUTH_URL=http://localhost:5173
BETTER_AUTH_SECRET=BETTER_AUTH_SECRET

YANDEX_CLIENT_ID=YANDEX_CLIENT_ID
YANDEX_CLIENT_SECRET=YANDEX_CLIENT_SECRET
ADMIN_AUTH_IDS=ADMIN_AUTH_IDS

GIGACHAT_SECRET_KEY=YOUR_GIGACHAT_AUTHORIZATION_KEY
GIGACHAT_API_SCOPE=GIGACHAT_API_PERS
GIGACHAT_MODEL=GigaChat-2
GIGACHAT_MAX_CONCURRENT=1

E2B_API_KEY=YOUR_E2B_API_KEY
E2B_PLAYWRIGHT_TEMPLATE=playwright-chromium
```

Подробнее про ИИ GigaChat и способы получение разных токенов можно узнать на их официальном сайте: https://developers.sber.ru/docs/ru/gigachat/guides/main

### [ОБЯЗАТЕЛЬНЫЙ ПУНКТ] HTTPS-сертификаты GigaChat

Если Node.js сообщает `fetch failed` с кодом TLS-проверки, установите официальные доверенные сертификаты по инструкции: https://developers.sber.ru/docs/ru/gigachat/certificates . Затем **до запуска** Node.js задайте путь к PEM-бандлу:

```powershell
cd .\backend
$env:NODE_EXTRA_CA_CERTS = (Resolve-Path '.\certs\russian-ca-bundle.pem').Path
npm run dev
```

Важно: Не отключайте TLS-проверку через `NODE_TLS_REJECT_UNAUTHORIZED=0`.

### Яндекс OAuth

Проверьте у зарегистрированного приложения Яндекса callback URL и разрешённые адреса входа. Callback должен совпадать с маршрутом, реально используемым вашим Better Auth `authRoutes` (не подставляйте URL наугад). Токены и Client Secret должны оставаться только на backend.

### E2B / Playwright

Для проверки практических заданий необходим E2B sandbox с установленными Node.js, Playwright и Chromium, а также подходящим шаблоном, настроенным в `E2B_PLAYWRIGHT_TEMPLATE`. Значение `playwright-chromium` приведено из подготовленного прототипа: **наличие именно такого шаблона в вашем аккаунте нужно подтвердить**. Без работающего проверяющего окружения успешный зачёт проставляться не должен.

## 6. Запуск приложения

Откройте **два терминала** из корня проекта.

Терминал № 1 — backend:

```powershell
cd .\backend
npm run dev
```

Терминал № 2 — frontend:

```powershell
cd .\frontend
npm run dev
```

В локальной конфигурации есть следующие проекты:

- **Frontend:** http://localhost:5173
- **Backend:** http://localhost:5000
- **Swagger UI:** http://localhost:5000/docs (если включён в development)

Порт backend и настройки Vite proxy сверяйте с текущей конфигурацией. Если frontend отправляет запросы на относительные URL `/api/...`, в `vite.config.ts` должен быть настроен прокси на Fastify:

```ts
server: {
  proxy: {
    '/api': 'http://localhost:5000',
  },
}
```

Этот фрагмент добавляется **в существующую** `defineConfig(...)`, а не в новый конфигурационный файл. При необходимости перезапустите Vite.

## 7. Быстрая проверка после запуска

1. Откройте `/learn`: загрузились опубликованные тома, главы и статьи.
2. Авторизуйтесь через Яндекс. При первом входе заполните анкету: `no_experience` / `beginner` / `middle` / `senior` и направление веб-разработки.
3. Проверьте `/search`: поиск по словам и русским словоформам; при настроенном `pg_trgm` — коррекция опечаток.
4. Откройте каталог тестов, попробуйте пройти тест и просмотреть результат.
5. Откройте `/practice/react/button-styles`: отредактируйте CSS и проверьте предпросмотр Sandpack.
6. Задайте вопрос ИИ-наставнику: `/api/practice/tasks/react-button-styles/ai/help` должен вернуть `{ "answer": "..." }`.
7. Отправьте CSS на проверку: результат поступает от **E2B + Playwright**, а не от браузерных тестов и не от ИИ.
8. Откройте `/practice/report`: сохранённые попытки, итоговый код и ИИ-разбор находятся в PostgreSQL.
9. Проверьте права доступа: сотрудник не должен видеть чужие попытки или административные операции.

Наличие/путь frontend-маршрута отчёта, статистики и других опциональных страниц зависит от актуального `AppRouter`.

## 8. Проверка качества кода

Выполните отдельно в `backend` и `frontend` (при наличии соответствующей конфигурации):

```powershell
npx tsc --noEmit
npx eslint .
npm run build
npm run
```

Последняя команда выводит доступные npm-скрипты. Если в `package.json` уже есть `lint`, `test`, `typecheck` — используйте именно их. Не считайте сборку заменой интеграционных и E2E-тестов.

## 9. Безопасность и ограничения

- Не коммитьте `.env`, приватные ключи, cookies и реальные пользовательские данные.
- `authUserId` Better Auth используется для локальных черновиков; для записи попыток backend должен получать **UUID прикладной таблицы `users` из подтверждённой сессии**.
- Sandpack предназначен для редактирования/предпросмотра, а не для защищённого зачёта. Итоговый результат должен устанавливаться серверной независимой проверкой.
- В текущем прототипе защищённая проверка рассчитана на **CSS-only** задачу с неизменяемым React-компонентом. Для произвольного JS/React-кода нужна дополнительно проверенная изоляция, ограничения сети, ресурсов и зависимостей.
- ИИ-анализ — вспомогательная обратная связь; он не должен подменять автоматическую техническую проверку или решение наставника.
- При отправке текста задания и пользовательского кода в GigaChat учитывайте внутреннюю политику компании о передаче данных сторонним API.
- Перед production-развёртыванием необходимы регулярные backup БД, тесты, очереди для длительных проверок, наблюдаемость, проверка ролей и секретов, аудит sandbox.

## 10. Полезные команды PostgreSQL

```powershell
# Проверка подключения
psql -h localhost -U webcodex -d webcodex_db -c "SELECT version();"

# Проверка профилей (не выводите результаты в публичные логи)
psql -h localhost -U webcodex -d webcodex_db -c "SELECT count(*) FROM users;"

# Количество практических попыток
psql -h localhost -U webcodex -d webcodex_db -c "SELECT status, count(*) FROM practical_attempts GROUP BY status;"
```

---

**Основные внешние сервисы:** GitHub (контент), Яндекс (OAuth), GigaChat (ИИ), E2B (проверка практических решений). Без доступа к отдельным сервисам соответствующие функции могут быть недоступны; базовые страницы каталога и БД должны работать независимо от ИИ и проверяющего сервиса.
