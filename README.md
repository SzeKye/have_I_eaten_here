# Have I Eaten Here?

A private, single-user restaurant and dish notebook built with Next.js App Router, Tailwind CSS, and Supabase.

## Run locally

1. Create a Supabase project and run supabase/migrations/001_init.sql in its SQL editor.
2. Copy .env.example to .env.local and fill in the project URL and anon key from Supabase.
3. Install packages with npm install.
4. Start the app with npm run dev.

Email/password sign-in and sign-up use Supabase Auth. Dish photos are stored in the private dish-photos bucket, with paths beginning with the signed-in user's ID.
