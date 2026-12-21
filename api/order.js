const crypto = require('crypto');
// Narxlar index.html bilan bir xil bo'lishi kerak
const P = {1:['Oq futbolka',89000],2:['Klassik shim',249000],3:['Kapyushonli xudi',279000],4:['Yozgi ko‘ylak',319000],5:['Keng jinsi',289000],6:['Oversayz futbolka',119000],7:['Bolalar xudisi',159000],8:['Bayram ko‘ylagi',199000]};
const cut = v => String(v || '').trim().slice(0, 200);
// O'zgaruvchi nomidagi katta-kichik harf farqlanmaydi
const env = name => String(Object.entries(process.env).find(([k]) => k.trim().toUpperCase() === name)?.[1] || '').trim();

module.exports = async (req, res) => {
  const BOT_TOKEN = env('BOT_TOKEN');
  const CHAT_ID = env('CHAT_ID');
  const tg = (method, body) => fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  }).then(r => r.json()).catch(() => ({ ok: false }));

  // Tekshiruv sahifasi (maxfiy qiymatlar ko'rsatilmaydi)
  if (req.method === 'GET') {
    const me = BOT_TOKEN ? await tg('getMe') : {};
    const chat = me.ok && CHAT_ID ? await tg('getChat', { chat_id: CHAT_ID }) : {};
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.status(200).send([
      `BOT_TOKEN: ${BOT_TOKEN ? 'bor' : 'YOQ'}`,
      `CHAT_ID: ${CHAT_ID ? 'bor' : 'YOQ'}`,
      `Token: ${me.ok ? 'togri, bot @' + me.result.username : 'XATO'}`,
      `Chat: ${chat.ok ? 'togri' : 'XATO'}`
    ].join('\n'));
  }
  if (req.method !== 'POST') return res.status(405).end();
  if (!BOT_TOKEN || !CHAT_ID) return res.status(500).json({ error: 'env' });
  const b = req.body || {};

  // So'rov haqiqatan Telegramdan kelganini tekshirish
  const data = new URLSearchParams(b.initData || '');
  const hash = data.get('hash');
  data.delete('hash');
  const check = [...data].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const sign = crypto.createHmac('sha256', secret).update(check).digest('hex');
  if (hash !== sign || Date.now() / 1000 - data.get('auth_date') > 86400) return res.status(403).end();

  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 30)
    .filter(i => P[i.id] && i.n >= 1 && i.n <= 20 && Number.isInteger(i.n));
  const name = cut(b.name), phone = cut(b.phone), addr = cut(b.addr);
  if (!items.length || !name || !phone || (!b.take && !addr)) return res.status(400).end();

  const sub = items.reduce((s, i) => s + P[i.id][1] * i.n, 0);
  const fee = b.take || sub >= 500000 ? 0 : 30000;
  let user = {};
  try { user = JSON.parse(data.get('user')) || {}; } catch {}
  const text = [
    '🛍 Yangi buyurtma',
    ...items.map(i => `${P[i.id][0]}, ${cut(i.size)} × ${i.n} = ${P[i.id][1] * i.n} so'm`),
    `Yetkazish: ${fee} so'm`,
    `Jami: ${sub + fee} so'm`,
    `Ism: ${name}`,
    `Telefon: ${phone}`,
    b.take ? 'Olib ketadi' : `Manzil: ${addr}`,
    user.username ? `Telegram: @${user.username}` : ''
  ].join('\n');

  const r = await tg('sendMessage', { chat_id: CHAT_ID, text });
  res.status(r.ok ? 200 : 502).json({ ok: r.ok });
};
