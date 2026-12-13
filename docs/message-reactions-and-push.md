# Реакции на сообщения и push-уведомления Kore

## Что добавлено

- Реакции ❤️ 😂 👍 🔥 😮 😢 к сообщениям. Один участник может выбрать одну реакцию на каждое сообщение; повторное нажатие снимает реакцию, выбор другого emoji меняет её.
- Push-подписка доступна только в установленном Kore (PWA в режиме standalone), не на обычной открытой вкладке сайта.
- Push приходят на устройства, где пользователь отдельно включил разрешение: личные/групповые сообщения, подписки, лайки, комментарии и реакции на сообщения.
- Содержимое личного сообщения не помещается на экран блокировки — показывается только уведомление о новом сообщении.

## 1. Применить миграцию

В корне проекта: `npx.cmd supabase db push --remote`

## 2. Сгенерировать ключи VAPID один раз

В PowerShell: `npx.cmd web-push generate-vapid-keys --json`

Команда выведет `publicKey` и `privateKey`. Сохрани их в надёжном месте. Не генерируй новую пару при каждом деплое: существующие подписки зависят от прежнего публичного ключа.

## 3. Секреты Supabase

Из корня проекта выполни команды, подставив свои значения (без фигурных скобок):

```powershell
npx.cmd supabase secrets set VAPID_PUBLIC_KEY=ТВОЙ_PUBLIC_KEY
npx.cmd supabase secrets set VAPID_PRIVATE_KEY=ТВОЙ_PRIVATE_KEY
npx.cmd supabase secrets set VAPID_SUBJECT=mailto:ТВОЯ_ПОЧТА
```

`SUPABASE_URL` и `SUPABASE_SERVICE_ROLE_KEY` доступны Edge Functions как системные переменные Supabase. Никогда не добавляй private key или service role key во фронтенд, `.env`, GitHub Variables или репозиторий.

## 4. Опубликовать Edge Function

```powershell
npx.cmd supabase functions deploy send-web-push --no-verify-jwt
```

Функция отключает стандартную проверку JWT на шлюзе, потому что её вызывает Database Webhook. Она самостоятельно проверяет точный заголовок `Authorization: Bearer <service_role_key>`. В Database Webhook обязательно выбери действие **Add auth header with service key**.

## 5. Добавить публичный VAPID-ключ в GitHub Actions Variables

GitHub → твой репозиторий → Settings → Secrets and variables → Actions → Variables. Создай переменную:

- `VITE_VAPID_PUBLIC_KEY` = значение `publicKey` из шага 2.

Это публичный ключ, его можно включать в клиентскую сборку. Приватный ключ сюда не добавляй. В workflow уже добавлена передача этой переменной в Vite. После её добавления запусти новый GitHub Actions build/deploy.

## 6. Создать Database Webhook в Supabase

Supabase Dashboard → Database → Webhooks → Create a new webhook:

- Name: `kore-send-web-push`
- Table: `public.notifications`
- Events: `INSERT` и `UPDATE`
- Webhook type: Supabase Edge Functions
- Edge Function: `send-web-push`
- Method: `POST`
- HTTP headers: `Content-Type: application/json` и **Add auth header with service key**.

Webhook запускается для обычных уведомлений аккаунта и реакций на сообщения. События `UPDATE` нужны для повторных комментариев/реакций на уже существующую запись уведомления; функция игнорирует обновления `read_at`, чтобы отметка «прочитано» не вызывала push. Edge Function отправляет push только по подпискам, которые пользователь сам создал из установленного приложения.

## 7. Включить на телефоне

1. Открой опубликованный Kore на телефоне.
2. Установи его на главный экран (Android — «Установить приложение»; iPhone/iPad — Safari → Поделиться → На экран Домой).
3. Запусти Kore с иконки на главном экране и войди в аккаунт.
4. Открой Настройки → Push-уведомления Kore → Включить уведомления.
5. Разреши уведомления в системном запросе.

На iPhone/iPad Web Push поддерживается для Home Screen web apps на iOS/iPadOS 16.4 и новее. На Android требуется браузер и ОС с поддержкой Web Push. В обычной вкладке сайта функция намеренно не предлагает включить push.

## Проверка

- Включи push на двух разных устройствах/аккаунтах (или попроси друга включить их).
- Отправь сообщение, поставь реакцию на сообщение, лайкни публикацию или подпишись на пользователя.
- Устройство получателя должно получить push, если Kore установлен на нём, подписка включена и ОС не блокирует уведомления.
- Если push не приходит, смотри Supabase → Edge Functions → send-web-push → Logs и Database Webhooks → Logs.
