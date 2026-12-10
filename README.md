# Have I Eaten Here?

A private, single-user restaurant and dish notebook built with Next.js App Router, Tailwind CSS, and Supabase.

## Project structure

~~~text
app/                          App Router pages and global styles
  dishes/page.tsx             Dish search and stats
  places/[id]/page.tsx        Place detail and visit history
  page.tsx                    Places feed
components/                   Auth, navigation, Quick Log, shared UI
lib/
  supabase/client.ts          Browser Supabase client
  types.ts                    Database row types
supabase/
  config.toml                 Edge Function settings
  migrations/001_init.sql     Tables, RLS, private photo bucket policies
  functions/telegram-bot/
    index.ts                  Telegram meal logging webhook
.env.example                  Frontend and Edge Function variables
~~~

## Setup

1. Create a Supabase project. In Authentication settings, enable Email sign-in.
2. In the Supabase SQL Editor, run the full contents of supabase/migrations/001_init.sql. This creates the tables, owner-only RLS policies, and the private dish-photos Storage bucket with folder-based access policies. No separate bucket creation is needed. In Storage, confirm that dish-photos exists and is not public.
3. Copy .env.example to .env.local. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY from your Supabase project. Keep service-role and bot credentials out of frontend variables; they are used only by the Edge Function.
4. Install and run the web app:

~~~sh
npm install
npm run dev
~~~

Open the local Next.js URL and create an account with email and password.

## Deploy the Telegram webhook

1. Create a Telegram bot with BotFather and obtain its bot token. Find your Telegram chat ID and the Supabase Auth user UUID that should own the records.
2. For local Edge Function serving, create supabase/functions/.env with SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, OWNER_USER_ID, WEBHOOK_SECRET, ALLOWED_CHAT_ID, and TELEGRAM_BOT_TOKEN. Do not commit this file. Telegram accepts WEBHOOK_SECRET values containing only letters, digits, underscores, and hyphens.
3. Install/use the Supabase CLI, sign in, and link this project:

~~~sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
~~~

4. Set the production Edge Function secrets and deploy. Replace each placeholder with its value. Supabase provides SUPABASE_URL to the deployed runtime. The function config already disables JWT verification; this deploy flag makes the webhook deployment explicit. The function authenticates requests itself using Telegram's secret-token header and the allowed chat ID.

~~~sh
supabase secrets set \
  SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key \
  OWNER_USER_ID=your-auth-user-uuid \
  WEBHOOK_SECRET=your-telegram-compatible-webhook-secret \
  ALLOWED_CHAT_ID=your-telegram-chat-id \
  TELEGRAM_BOT_TOKEN=your-telegram-bot-token
supabase functions deploy telegram-bot --no-verify-jwt
~~~

5. Export the three values below in your shell, replacing the examples, then register the deployed HTTPS function URL with Telegram. This exact curl request passes the webhook URL and the same secret token checked by the function:

~~~sh
export PROJECT_REF=your-supabase-project-ref
export TELEGRAM_BOT_TOKEN=your-telegram-bot-token
export WEBHOOK_SECRET=your-telegram-compatible-webhook-secret

curl --fail-with-body --request POST "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
  --data-urlencode "url=https://$PROJECT_REF.supabase.co/functions/v1/telegram-bot" \
  --data-urlencode "secret_token=$WEBHOOK_SECRET"
~~~

Send /help to the bot for the accepted format. For example:

~~~text
Stuff'd, Kent Ridge | Butter Chicken Biryani $8.50 5/5 extra garlic aioli
Koufu | Kopi Peng 2/5 skip
~~~

Telegram sends the configured secret in X-Telegram-Bot-Api-Secret-Token; the function rejects a wrong secret with 401 and a different chat ID with 403. Telegram requires the setWebhook secret token to use only A-Z, a-z, 0-9, underscore, or hyphen. [Telegram Bot API: setWebhook](https://core.telegram.org/bots/api#setwebhook)
