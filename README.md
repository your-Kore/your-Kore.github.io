# Kore — social, made human

Стартовый проект социальной сети Kore. Первый этап включает основу продукта: адаптивное тёмное приложение, регистрацию и вход через Supabase Auth, автоматическое создание профиля, редактирование профиля, приватность профиля, загрузку аватара и PWA-оболочку для установки на телефон.

> Это foundation/MVP первого этапа, а не уже готовая соцсеть. Лента, публикации, реакции, подписки, поиск, чаты, уведомления и инструменты модерации предусмотрены архитектурным планом, но ещё не реализованы в интерфейсе.

## Технологии

- React 19 + TypeScript
- Vite 8
- Supabase Auth + PostgreSQL + Storage
- PWA manifest + service worker
- Lucide icons

Публичный клиент использует только Supabase Project URL и Publishable key. Секретные/`service_role` ключи в браузер не помещаются. Доступ к профилям и аватарам контролируется RLS/Storage policies.

Подробная схема доверенных границ, RLS и будущих таблиц описана в [docs/architecture.md](docs/architecture.md).

## Что реализовано в первом этапе

1. Открытая регистрация по email и паролю, вход и выход.
2. Подтверждение email, если оно включено в настройках Supabase.
3. Восстановление пароля по email.
4. Уникальный username и отображаемое имя; профиль автоматически создаётся триггером при регистрации.
5. Редактирование имени, username, описания и видимости профиля.
6. Загрузка аватара JPG/PNG/WebP до 3 МБ в отдельный Storage bucket.
7. Стартовый dashboard, навигация и адаптивная мобильная оболочка.
8. PWA manifest, иконки 192/512 и service worker. API/auth-запросы не кэшируются.
9. Начальные правила/политика приватности как шаблоны, которые необходимо юридически доработать перед публичным запуском.

## Требования

- Node.js 22.12+ (для Vite 8; Node 24 также подойдёт)
- npm
- отдельный Supabase project для Kore

## Быстрый запуск локально

1. Создай новый Supabase project. Не используй проект школьного сайта Howork.
2. В корне Kore скопируй шаблон окружения:

   **Windows PowerShell:**

   ```powershell
   Copy-Item .env.example .env.local
   notepad .env.local
   ```

   Вставь URL проекта и публичный Publishable key:

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   VITE_APP_URL=http://localhost:5173
   ```

3. Установи зависимости и запусти сайт:

   ```powershell
   npm.cmd install
   npm.cmd run dev
   ```

4. Открой адрес, показанный Vite (обычно `http://localhost:5173`). После `npm.cmd install` появится `package-lock.json`; добавь его в Git, чтобы зафиксировать разрешённые версии зависимостей. Без Supabase-переменных приложение покажет экран настройки, а не сломается.

## Подключение Supabase CLI и применение миграции (Windows 11)

Открой PowerShell в корне проекта — в этой папке есть `supabase/config.toml`.

```powershell
npx.cmd supabase@latest login
npx.cmd supabase@latest link --project-ref YOUR_PROJECT_REF
npx.cmd supabase@latest db push --remote
```

Вместо `YOUR_PROJECT_REF` вставь Reference ID именно нового проекта Kore. Миграция `supabase/migrations/202612120001_initial_core.sql` создаст:

- `profiles` — данные профиля;
- `user_roles` — роли `member`, `moderator`, `admin`;
- триггер, который создаёт профиль и роль `member` при регистрации в Supabase Auth;
- `is_kore_moderator()` — серверную проверку роли для будущих moderation tools;
- Storage bucket `avatars` и политики доступа к нему;
- RLS-политики: публичные профили видны только вошедшим участникам, приватные — только владельцу; менять профиль можно только владельцу.

Миграция рассчитана на чистый отдельный Supabase project Kore. Применяй её только в нём.

### Назначить администратора (для будущих инструментов модерации)

Пока административная панель не реализована. Когда появится первый модератор, сначала создай обычный аккаунт через Kore, затем найди его UUID в **Authentication → Users** и выполни в SQL Editor от имени владельца проекта:

```sql
insert into public.user_roles (user_id, role)
values ('UUID_ПОЛЬЗОВАТЕЛЯ', 'admin')
on conflict (user_id) do update set role = excluded.role;
```

Обычный пользователь не может менять таблицу ролей через клиентское приложение.

## Настройки Supabase Auth

В Supabase Dashboard открой **Authentication → URL Configuration**:

- **Site URL** — URL опубликованного приложения;
- **Redirect URLs** — добавь `http://localhost:5173/**` для разработки и точный URL production-сайта, включая подпапку GitHub Pages, если используется. Для GitHub Pages также добавь этот production URL в Supabase Redirect URLs.

Проверь настройки email confirmation и установи минимальную длину пароля не менее 10 символов. Для теста можно использовать встроенную отправку Supabase, но для реальной публичной регистрации настрой свой SMTP-провайдер и ограничения отправки писем.

## Публикация через GitHub Pages

1. Создай отдельный GitHub repository для Kore и загрузи туда проект.
2. В репозитории выбери **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. В **Settings → Secrets and variables → Actions → Variables** добавь:
   - `VITE_SUPABASE_URL` — Project URL;
   - `VITE_SUPABASE_PUBLISHABLE_KEY` — публичный Publishable key;
   - `VITE_APP_URL` — точный опубликованный URL приложения.
4. Push в `main` запустит `.github/workflows/deploy.yml`.

Vite config автоматически определяет базовый путь по GitHub repository: сайт `owner.github.io` публикуется в `/`, project site — в `/<repo>/`.

## Установка на телефон

После публикации открой Kore в Chrome/Edge на Android и выбери **Установить приложение** или **Добавить на главный экран**. Внутри авторизованной области поддерживается подсказка установки, если браузер предоставляет `beforeinstallprompt`. На iPhone используй Safari → Поделиться → На экран «Домой».

PWA — это устанавливаемая web-версия, а не отдельный APK из Google Play. Нативное Android/iOS-приложение может быть следующим этапом (например, через Expo/React Native или Capacitor).

## Структура проекта

```text
kore-starter/
├── public/
│   ├── icons/                 # Kore PWA icons
│   ├── manifest.webmanifest
│   ├── sw.js                 # cache only app shell, never Supabase API
│   ├── privacy.html
│   └── terms.html
├── src/
│   ├── components/           # shared UI (brand)
│   ├── lib/                   # Supabase + profile services
│   ├── types/                 # database types
│   ├── App.tsx                # Auth + dashboard + profile settings
│   └── styles.css
├── supabase/
│   ├── migrations/            # SQL schema and RLS
│   └── config.toml
└── .github/workflows/         # GitHub Pages deployment
```

## Roadmap после foundation

- Этап 2: посты с изображениями, лента, комментарии и реакции.
- Этап 3: поиск людей и подписки, домашняя/персональная лента.
- Этап 4: личные и групповые сообщения через Supabase Realtime.
- Этап 5: уведомления, жалобы, блокировки и модерация.
- Этап 6: нативные мобильные приложения и push.

## Важные замечания перед публичным запуском

Kore задуман как глобальная социальная сеть с открытой регистрацией. До публичного запуска нужно определить применимые минимальные возрастные требования, подготовить полноценные Terms/Privacy с юридической проверкой, настроить SMTP, антиспам/rate limiting, процедуры удаления/экспорта данных, жалобы, блокировки, модерацию, резервное копирование и мониторинг. Не приглашай широкую аудиторию, пока эти процессы не готовы.


## Этап 2 — социальные функции

Инструкция по установке обновления, применению миграции и назначению администратора находится в [`docs/phase-2-installation.md`](docs/phase-2-installation.md). Новая миграция: `supabase/migrations/202612120002_social_features.sql`.
