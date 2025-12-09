# Insurance Registration and Payment System

Sistema sug'urta ro'yxatdan o'tish va to'lovlarni boshqarish uchun Telegram bot va admin panel.

## Xususiyatlari

### Telegram Bot
- O'zbek, Rus va Krill tillarida ishlovchi interfeys
- Avtomobil sug'urtasi ro'yxatdan o'tish jarayoni
- Avtomatik narx hisoblash
- Hujjat yuklash (texnik pasport, haydovchi pasportlari)
- To'lov usullarini tanlash
- Real-time holat yangilanishlari

### Admin Panel
- Login/parol bilan autentifikatsiya
- Barcha arizalarni ko'rish va boshqarish
- Arizalar holatini o'zgartirish
- Foydalanuvchilarga hujjat yuborish
- To'lov karta raqamlarini boshqarish
- O'zbek tilida interfeys

## Texnologiyalar

- Node.js
- Express.js
- MongoDB & Mongoose
- node-telegram-bot-api
- Handlebars
- TailwindCSS
- Express Session

## O'rnatish

1. Loyihani klonlash:
```bash
cd project
```

2. Paketlarni o'rnatish:
```bash
npm install
```

3. `.env` faylini sozlash:
```env
MONGODB_URI=mongodb://localhost:27017/insurance_system
TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here
SESSION_SECRET=your_session_secret_here
PORT=3000
```

4. MongoDB serverni ishga tushirish (alohida terminal):
```bash
mongod
```

5. Admin foydalanuvchi yaratish:
```bash
npm run create-admin
```

Bu sizga default admin yaratadi:
- Email: admin@insurance.uz
- Parol: admin123

6. Serverni ishga tushirish:
```bash
npm start
```

Server http://localhost:3000 da ishga tushadi.

## Telegram Bot Token Olish

1. Telegram'da @BotFather ga yozing
2. `/newbot` buyrug'ini yuboring
3. Bot nomini va username kiriting
4. Token olganingizdan so'ng, `.env` fayliga qo'shing

## Foydalanish

### Telegram Bot

1. Telegram'da botingizni qidiring
2. `/start` buyrug'ini yuboring
3. Ko'rsatmalarga amal qiling:
   - Tilni tanlang
   - Telefon raqamingizni ulashing
   - Viloyat va mashina turini tanlang
   - Sug'urta muddati va turini tanlang
   - Hujjatlarni yuklang
   - Ma'lumotlarni tasdiqlang

### Admin Panel

1. Brauzerda http://localhost:3000/admin/login ga o'ting
2. Email va parol bilan kiring (admin@insurance.uz / admin123)
3. Dashboard'da barcha arizalarni ko'ring
4. Har bir arizani ochib:
   - Statusini o'zgartiring
   - To'lovni tasdiqlang
   - Hujjat yuklang va foydalanuvchiga yuboring

## Narx Hisoblash Qoidalari

### Toshkent shahri va Toshkent viloyati:
- Yengil mashina: 20kun - 33,600 | 6oy - 117,600 | 1yil - 168,000
- Yuk mashina: 20kun - 50,000 | 6oy - 150,000 | 1yil - 220,000

### Boshqa viloyatlar (Cheklangan):
- Yengil mashina: 20kun - 8,000 | 6oy - 28,000 | 1yil - 40,000
- Yuk mashina: 20kun - 9,600 | 6oy - 33,600 | 1yil - 48,000

### Boshqa viloyatlar (Cheklanmagan):
- Yengil mashina: 20kun - 24,000 | 6oy - 84,000 | 1yil - 120,000
- Yuk mashina: 20kun - 28,800 | 6oy - 100,800 | 1yil - 144,000

### Maxsus texnika:
- 1 yillik - 48,000 so'm

## Loyiha Strukturasi

```
project/
├── bot/
│   ├── bot.js           # Telegram bot asosiy logikasi
│   └── messages.js      # Xabarlar va tarjimalar
├── config/
│   └── database.js      # MongoDB ulanish sozlamalari
├── middleware/
│   └── auth.js          # Admin autentifikatsiya
├── models/
│   ├── Admin.js         # Admin model
│   ├── Application.js   # Ariza model
│   ├── Settings.js      # Sozlamalar model
│   └── User.js          # Foydalanuvchi model
├── routes/
│   └── adminRoutes.js   # Admin panel route'lari
├── scripts/
│   └── createAdmin.js   # Admin yaratish skript
├── utils/
│   └── priceCalculator.js  # Narx hisoblash
├── views/
│   ├── layouts/
│   │   └── main.hbs     # Asosiy shablon
│   └── admin/
│       ├── login.hbs    # Login sahifasi
│       ├── dashboard.hbs # Dashboard
│       ├── application.hbs # Ariza tafsilotlari
│       └── settings.hbs # Sozlamalar
├── uploads/             # Yuklangan fayllar
├── .env                 # Muhit o'zgaruvchilari
├── server.js           # Server kirish nuqtasi
└── package.json        # NPM dependencies
```

## Muhim Eslatmalar

1. MongoDB ishga tushirilgan bo'lishi kerak
2. Telegram bot tokeni to'g'ri sozlangan bo'lishi kerak
3. Fayllar `uploads/` papkasiga saqlanadi
4. Admin parolini o'zgartirish tavsiya etiladi
5. Production muhitda `.env` faylini himoyalang

## Muammolarni Hal Qilish

**Bot javob bermayapti:**
- `.env` faylida TELEGRAM_BOT_TOKEN to'g'ri ekanligini tekshiring
- Server ishga tushganligini tekshiring
- Internet ulanishini tekshiring

**MongoDB ulanmayapti:**
- MongoDB server ishga tushganligini tekshiring
- MONGODB_URI to'g'ri ekanligini tekshiring

**Admin panelga kira olmayapman:**
- `npm run create-admin` buyrug'ini ishga tushiring
- Email: admin@insurance.uz
- Parol: admin123
