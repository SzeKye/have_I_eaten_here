import { createClient } from 'npm:@supabase/supabase-js@2';

const usage = 'Send one line like: Place Name, Area | Dish Name $8.50 4/5 notes\nExample: Stuff’d, Kent Ridge | Butter Chicken Biryani $8.50 5/5 extra garlic aioli';
const encoder = new TextEncoder();

type TelegramUpdate = {
  message?: { chat?: { id?: number | string }; text?: string };
};
type ParsedLog = {
  placeName: string;
  area: string | null;
  dishName: string;
  price: number | null;
  rating: number | null;
  notes: string | null;
  wouldReorder: boolean;
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

function constantTimeEqual(left: string, right: string): boolean {
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  let mismatch = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) mismatch |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return mismatch === 0;
}

function parseLog(text: string): ParsedLog | null {
  const line = text.split(/\r?\n/, 1)[0].trim();
  const separator = line.indexOf('|');
  if (separator < 1 || separator === line.length - 1) return null;
  const placePart = line.slice(0, separator).trim();
  const dishPart = line.slice(separator + 1).trim();
  if (!placePart || !dishPart) return null;

  const areaSeparator = placePart.lastIndexOf(',');
  const placeName = (areaSeparator > 0 ? placePart.slice(0, areaSeparator) : placePart).trim();
  const area = areaSeparator > 0 ? placePart.slice(areaSeparator + 1).trim() || null : null;
  const ratingMatch = /\b([1-5])\s*\/\s*5\b/.exec(dishPart);
  let dishName = '';
  let notes = '';
  let price: number | null = null;

  if (ratingMatch && ratingMatch.index !== undefined) {
    const beforeRating = dishPart.slice(0, ratingMatch.index).trim();
    notes = dishPart.slice(ratingMatch.index + ratingMatch[0].length).trim();
    const priceMatch = /\$(\d+(?:\.\d{1,2})?)/.exec(beforeRating);
    if (priceMatch?.index !== undefined) {
      price = Number(priceMatch[1]);
      dishName = (beforeRating.slice(0, priceMatch.index) + ' ' + beforeRating.slice(priceMatch.index + priceMatch[0].length)).trim();
    } else {
      dishName = beforeRating;
    }
  } else {
    const priceMatch = /\$(\d+(?:\.\d{1,2})?)/.exec(dishPart);
    if (priceMatch?.index !== undefined) {
      price = Number(priceMatch[1]);
      dishName = dishPart.slice(0, priceMatch.index).trim();
      notes = dishPart.slice(priceMatch.index + priceMatch[0].length).trim();
    } else {
      const marker = /\b(skip|avoid)\b/i.exec(dishPart);
      if (marker?.index !== undefined) {
        dishName = dishPart.slice(0, marker.index).trim();
        notes = dishPart.slice(marker.index).trim();
      } else {
        dishName = dishPart;
      }
    }
  }

  if (!placeName || !dishName || (price !== null && (!Number.isFinite(price) || price > 999999.99))) return null;
  const rating = ratingMatch ? Number(ratingMatch[1]) : null;
  const avoidText = /\b(skip|avoid)\b/i.test(line);
  return {
    placeName, area, dishName, price, rating, notes: notes || null,
    wouldReorder: !(rating !== null && rating <= 2) && !avoidText,
  };
}

async function sendTelegramMessage(token: string, chatId: number | string, text: string) {
  const response = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  if (!response.ok) throw new Error('Telegram sendMessage returned ' + response.status);
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const webhookSecret = Deno.env.get('WEBHOOK_SECRET');
  const allowedChatId = Deno.env.get('ALLOWED_CHAT_ID');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const ownerUserId = Deno.env.get('OWNER_USER_ID');
  const telegramBotToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
  if (!webhookSecret || !allowedChatId || !supabaseUrl || !serviceRoleKey || !ownerUserId || !telegramBotToken) {
    console.error('Missing one or more required Telegram webhook secrets.');
    return json({ error: 'Webhook is not configured' }, 500);
  }

  const suppliedSecret = request.headers.get('X-Telegram-Bot-Api-Secret-Token') ?? '';
  if (!constantTimeEqual(suppliedSecret, webhookSecret)) return json({ error: 'Unauthorized' }, 401);
  let update: TelegramUpdate;
  try {
    update = await request.json() as TelegramUpdate;
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  const message = update.message;
  if (!message) return json({ ok: true, ignored: true });
  const chatId = message.chat?.id;
  if (chatId === undefined || String(chatId) !== allowedChatId) return json({ error: 'Forbidden' }, 403);

  const reply = async (replyText: string) => {
    try {
      await sendTelegramMessage(telegramBotToken, chatId, replyText);
    } catch (error) {
      // Avoid Telegram retrying a message after the database write has succeeded.
      console.error('Could not send Telegram reply:', error);
    }
  };
  const text = message.text?.trim() ?? '';
  if (/^\/help(?:@\w+)?(?:\s|$)/i.test(text)) {
    await reply(usage);
    return json({ ok: true });
  }
  const parsed = parseLog(text);
  if (!parsed) {
    await reply('I couldn’t read that meal. ' + usage);
    return json({ ok: true, logged: false });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    const { data: candidates, error: lookupError } = await supabase
      .from('places').select('id, name, status').eq('user_id', ownerUserId).ilike('name', parsed.placeName);
    if (lookupError) throw lookupError;
    let place = candidates?.find((candidate) => candidate.name.trim().toLocaleLowerCase() === parsed.placeName.toLocaleLowerCase());
    if (!place) {
      const { data, error } = await supabase.from('places').insert({
        user_id: ownerUserId, name: parsed.placeName, area: parsed.area, status: 'visited',
      }).select('id, name, status').single();
      if (error) throw error;
      place = data;
    } else if (place.status === 'wishlist') {
      const { error } = await supabase.from('places').update({ status: 'visited' }).eq('id', place.id).eq('user_id', ownerUserId);
      if (error) throw error;
    }

    const { data: visit, error: visitError } = await supabase.from('visits').insert({
      user_id: ownerUserId, place_id: place.id, visited_on: new Date().toISOString().slice(0, 10),
    }).select('id').single();
    if (visitError) throw visitError;
    const { error: dishError } = await supabase.from('dishes').insert({
      user_id: ownerUserId, place_id: place.id, visit_id: visit.id,
      name: parsed.dishName, price: parsed.price, rating: parsed.rating,
      would_reorder: parsed.wouldReorder, notes: parsed.notes,
    });
    if (dishError) throw dishError;

    const priceText = parsed.price === null ? '' : ' · $' + parsed.price.toFixed(2);
    const ratingText = parsed.rating === null ? '' : ' · ' + parsed.rating + '/5';
    const avoidText = parsed.wouldReorder ? '' : ' · marked “skip next time”';
    await reply('Logged ' + parsed.dishName + ' at ' + place.name + priceText + ratingText + avoidText + '.');
    return json({ ok: true, logged: true, place: place.name, dish: parsed.dishName });
  } catch (error) {
    console.error('Telegram meal log failed:', error);
    await reply('I couldn’t save that meal just now. Please try again in a moment.');
    return json({ ok: true, logged: false });
  }
});
