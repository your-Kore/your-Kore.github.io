KORE — РЕАКЦИИ И PUSH-УВЕДОМЛЕНИЯ

1) Распакуй архив прямо в корень существующего проекта Kore и согласись на замену файлов.
2) В PowerShell из папки проекта выполни:
   npx.cmd supabase db push --remote
3) Сгенерируй VAPID-ключи ОДИН РАЗ:
   npx.cmd web-push generate-vapid-keys --json
   Сохрани publicKey и privateKey. Не генерируй новую пару при каждом обновлении.
4) Добавь секреты в Supabase:
   npx.cmd supabase secrets set VAPID_PUBLIC_KEY=ТВОЙ_PUBLIC_KEY
   npx.cmd supabase secrets set VAPID_PRIVATE_KEY=ТВОЙ_PRIVATE_KEY
   npx.cmd supabase secrets set VAPID_SUBJECT=mailto:ТВОЯ_ПОЧТА
5) Разверни Edge Function:
   npx.cmd supabase functions deploy send-web-push --no-verify-jwt
6) В GitHub → Settings → Secrets and variables → Actions → Variables добавь:
   VITE_VAPID_PUBLIC_KEY = значение publicKey.
   Это публичный ключ. Private key в GitHub, VITE_переменные и исходники НЕ добавлять.
7) В Supabase → Database → Webhooks создай webhook:
   - Table: public.notifications
   - Events: INSERT и UPDATE
   - Type: Supabase Edge Functions → send-web-push → POST
   - Header: Content-Type: application/json
   - Нажми “Add auth header with service key”.
8) Отправь изменения в GitHub, дождись успешной сборки Pages.
9) На телефоне установи Kore на главный экран, открой его именно с иконки,
   войди в аккаунт → Настройки → Push-уведомления Kore → Включить уведомления.

Реакции: в чате нажми кнопку со смайлом под сообщением. Повторное нажатие
на выбранную реакцию снимает её; выбор другого emoji меняет реакцию.

Push-подписка в интерфейсе намеренно доступна только в установленном PWA,
а не в обычной вкладке сайта. Push требуют HTTPS, поддержку браузером и разрешение
пользователя. На iPhone/iPad нужен iOS/iPadOS 16.4+ и Kore, добавленный на экран Домой.

Подробные шаги и диагностика: docs/message-reactions-and-push.md
