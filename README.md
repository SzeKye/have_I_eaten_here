# Have I Eaten Here?

A private, single-user restaurant and dish notebook built with Next.js App Router, Tailwind CSS, and Supabase.

## Run locally

1. Create a Supabase project and run supabase/migrations/001_init.sql in its SQL editor.
2. Copy .env.example to .env.local and fill in the project URL and anon key from Supabase.
3. Install packages with npm install.
4. Start the app with npm run dev.

Email/password sign-in and sign-up use Supabase Auth. Dish photos are stored in the private dish-photos bucket, with paths beginning with the signed-in user's ID.

## Telegram quick log

Deploy the Edge Function with supabase functions deploy telegram-bot. Set these Edge Function secrets: WEBHOOK_SECRET, ALLOWED_CHAT_ID, OWNER_USER_ID, SUPABASE_SERVICE_ROLE_KEY, and TELEGRAM_BOT_TOKEN. Supabase supplies SUPABASE_URL to the function runtime.

Register the deployed function URL with Telegram's setWebhook method and set its secret_token to the same value as WEBHOOK_SECRET. The function checks that header and the configured chat ID before it reads a message. Send /help to see the supported one-line format.
