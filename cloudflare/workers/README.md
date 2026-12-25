# Cloudflare — отзывы и уведомления

Резервная копия исходников действующих Workers проекта «Голос истории».

## Файлы

- `reviews.js` — Worker `golos-history-reviews`, API отзывов, модерация, Turnstile и отправка уведомлений.
- `notify.js` — Worker `golos-history-notify`, существующие уведомления и RPC-точка входа `ReviewNotifier` для отзывов.

## Настройки

В `golos-history-reviews` должны быть настроены

- D1 binding `DB` к существующей базе `golos-history-reviews`.
- Service binding `REVIEW_NOTIFIER` к `golos-history-notify`, entrypoint `ReviewNotifier`.
- Secrets `ADMIN_TOKEN`, `TURNSTILE_SECRET_KEY`, `RESEND_API_KEY`.
- Variables `TURNSTILE_SITE_KEY`, `REVIEW_EMAIL_TO` (адрес получателя).

В `golos-history-notify` должны быть настроены secrets `TELEGRAM_BOT_TOKEN` и `TELEGRAM_CHAT_ID`. Сохраните остальные действующие привязки и настройки этого Worker.

Отправитель писем в коде — `reviews@notify.golos-istorii.ru`. Для отправки домен должен быть подтверждён в Resend. DNS-записи для Resend управляются отдельно у DNS-провайдера.

## Восстановление

1. Сохраните текущие версии Workers и резервную копию D1 перед изменениями.
2. В Cloudflare восстановите исходники соответствующих Workers. Для RPC сначала разверните `notify.js`, затем `reviews.js`.
3. Проверьте привязки и восстановите secrets из защищённого хранилища. Значения секретов в этот репозиторий не входят.
4. Используйте существующую D1 с таблицей `reviews`. Данные отзывов и DNS-записи в эту копию не входят.
5. Проверьте GET `/api/reviews` на Worker, вход в модерацию и отправьте тестовый отзыв с сайта. Убедитесь, что уведомления пришли в Telegram и на почту. Тестовый отзыв отклоните в админке.

Изменения файлов в GitHub сами по себе не развёртывают Workers. Перед публикацией проверьте настройки и используйте штатный процесс развёртывания Cloudflare. Секреты и реальные данные клиентов в GitHub не добавляйте.
