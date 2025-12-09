const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Application = require('../models/Application');
const Settings = require('../models/Settings');
const { messages, regions, carTypes, durations, insuranceTypes } = require('./messages');
const { calculateInsurancePrice } = require('../utils/priceCalculator');

const token = process.env.TELEGRAM_BOT_TOKEN;
const bot = new TelegramBot(token, { polling: true });

const userSessions = {};

const getSession = (chatId) => {
  if (!userSessions[chatId]) {
    userSessions[chatId] = {
      step: 'start',
      data: {}
    };
  }
  return userSessions[chatId];
};

const clearSession = (chatId) => {
  delete userSessions[chatId];
};

bot.onText(/\/start/, async (msg) => {
  const chatId = msg.chat.id;
  clearSession(chatId);

  const session = getSession(chatId);
  session.step = 'language';

  const keyboard = {
    keyboard: [
      ['O\'zbek'],
      ['Русский'],
      ['Крилл']
    ],
    resize_keyboard: true,
    one_time_keyboard: true
  };

  bot.sendMessage(chatId, messages.uz.welcome, { reply_markup: keyboard });
});

bot.onText(/\/aloqa/, async (msg) => {
  const chatId = msg.chat.id;
  
  const contactKeyboard = {
    inline_keyboard: [
      [{ text: '📞 Aloqa', url: 'https://t.me/MNN1207' }]
    ]
  };

  bot.sendMessage(chatId, 'Biz bilan bog\'laning uchun mana bu nomer 88 147 74 47\ntelegram orqali esa: t.me/MNN1207', { reply_markup: contactKeyboard });
});

bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text;
  const session = getSession(chatId);

  if (text === '/start' || text === '/aloqa') return;

  try {
    switch (session.step) {
      case 'language':
        await handleLanguageSelection(chatId, text, session);
        break;
      case 'phone':
        await handlePhoneNumber(chatId, msg, session);
        break;
      case 'region':
        await handleRegion(chatId, text, session);
        break;
      case 'carType':
        await handleCarType(chatId, text, session);
        break;
      case 'duration':
        await handleDuration(chatId, text, session);
        break;
      case 'insuranceType':
        await handleInsuranceType(chatId, text, session);
        break;
      case 'carDocFront':
        await handleCarDocFront(chatId, msg, session);
        break;
      case 'carDocBack':
        await handleCarDocBack(chatId, msg, session);
        break;
      case 'drivers':
        await handleDrivers(chatId, msg, session);
        break;
      case 'confirmation':
        await handleConfirmation(chatId, text, session);
        break;
      case 'payment':
        await handlePaymentMethod(chatId, text, session);
        break;
      case 'paymentProof':
        await handlePaymentProof(chatId, msg, session);
        break;
      case 'payment_options':
        await handlePaymentOptions(chatId, text, session);
        break;
      case 'payment_self':
        await handlePaymentSelf(chatId, msg, session);
        break;
      case 'payment_card':
        await handlePaymentCard(chatId, msg, session);
        break;
      case 'payment_confirmation':
        await handlePaymentConfirmation(chatId, text, session);
        break;
      case 'final_options':
        await handleFinalOptions(chatId, text, session);
        break;
    }
  } catch (error) {
    console.error('Error handling message:', error);
    bot.sendMessage(chatId, 'Xatolik yuz berdi. Iltimos, qaytadan urinib ko\'ring.');
  }
});

async function handleLanguageSelection(chatId, text, session) {
  let language = 'uz';
  if (text === 'Русский') language = 'ru';
  if (text === 'Крилл') language = 'uzk';

  session.data.language = language;
  session.step = 'phone';

  const keyboard = {
    keyboard: [[{
      text: messages[language].shareContact,
      request_contact: true
    }]],
    resize_keyboard: true,
    one_time_keyboard: true
  };

  bot.sendMessage(chatId, messages[language].phoneRequest, { reply_markup: keyboard });
}

async function handlePhoneNumber(chatId, msg, session) {
  const lang = session.data.language || 'uz';

  let phoneNumber;
  if (msg.contact) {
    phoneNumber = msg.contact.phone_number;
  } else if (msg.text) {
    phoneNumber = msg.text;
  } else {
    bot.sendMessage(chatId, messages[lang].phoneRequest);
    return;
  }

  session.data.phoneNumber = phoneNumber;
  session.data.telegramId = chatId.toString();
  session.step = 'region';

  let user = await User.findOne({ telegramId: chatId.toString() });
  if (!user) {
    user = new User({
      telegramId: chatId.toString(),
      phoneNumber: phoneNumber,
      language: lang
    });
    await user.save();
  }

  const keyboard = {
    keyboard: regions.map(r => [r]),
    resize_keyboard: true,
    one_time_keyboard: true
  };

  bot.sendMessage(chatId, messages[lang].regionRequest, { reply_markup: keyboard });
}

async function handleRegion(chatId, text, session) {
  const lang = session.data.language || 'uz';

  if (!regions.includes(text)) {
    bot.sendMessage(chatId, messages[lang].regionRequest);
    return;
  }

  session.data.region = text;
  session.step = 'carType';

  const keyboard = {
    keyboard: carTypes[lang].map(ct => [ct.text]),
    resize_keyboard: true,
    one_time_keyboard: true
  };

  bot.sendMessage(chatId, messages[lang].carTypeRequest, { reply_markup: keyboard });
}

async function handleCarType(chatId, text, session) {
  const lang = session.data.language || 'uz';

  const carType = carTypes[lang].find(ct => ct.text === text);
  if (!carType) {
    bot.sendMessage(chatId, messages[lang].carTypeRequest);
    return;
  }

  session.data.carType = carType.value;

  // Check if it's cargo vehicle (yuk) in Tashkent
  const isToshkent = session.data.region === 'Toshkent shahri' || session.data.region === 'Toshkent viloyati';
  
  if (carType.value === 'maxsus') {
    session.data.duration = 'none';
    session.data.insuranceType = 'none';
    session.step = 'carDocFront';
    bot.sendMessage(chatId, messages[lang].carDocFrontRequest, { reply_markup: { remove_keyboard: true } });
  } else if (carType.value === 'yuk' && isToshkent) {
    // Cargo vehicles in Tashkent automatically get 1-year duration
    session.data.duration = '1yil';
    session.data.insuranceType = 'cheklanmagan';
    session.step = 'carDocFront';
    bot.sendMessage(chatId, messages[lang].carDocFrontRequest, { reply_markup: { remove_keyboard: true } });
  } else {
    session.step = 'duration';
    const keyboard = {
      keyboard: durations[lang].map(d => [d.text]),
      resize_keyboard: true,
      one_time_keyboard: true
    };
    bot.sendMessage(chatId, messages[lang].durationRequest, { reply_markup: keyboard });
  }
}

async function handleDuration(chatId, text, session) {
  const lang = session.data.language || 'uz';

  const duration = durations[lang].find(d => d.text === text);
  if (!duration) {
    bot.sendMessage(chatId, messages[lang].durationRequest);
    return;
  }

  session.data.duration = duration.value;

  const isToshkent = session.data.region === 'Toshkent shahri' || session.data.region === 'Toshkent viloyati';

  if (isToshkent) {
    // Toshkent uchun cheklanmagan sug'urta (haydovchi qo'shish kerak emas)
    session.data.insuranceType = 'cheklanmagan';
    session.step = 'carDocFront';
    bot.sendMessage(chatId, messages[lang].carDocFrontRequest, { reply_markup: { remove_keyboard: true } });
  } else {
    session.step = 'insuranceType';
    const keyboard = {
      keyboard: insuranceTypes[lang].map(it => [it.text]),
      resize_keyboard: true,
      one_time_keyboard: true
    };
    bot.sendMessage(chatId, messages[lang].insuranceTypeRequest, { reply_markup: keyboard });
  }
}

async function handleInsuranceType(chatId, text, session) {
  const lang = session.data.language || 'uz';

  const insuranceType = insuranceTypes[lang].find(it => it.text === text);
  if (!insuranceType) {
    bot.sendMessage(chatId, messages[lang].insuranceTypeRequest);
    return;
  }

  session.data.insuranceType = insuranceType.value;
  session.step = 'carDocFront';

  bot.sendMessage(chatId, messages[lang].carDocFrontRequest, { reply_markup: { remove_keyboard: true } });
}

async function handleCarDocFront(chatId, msg, session) {
  const lang = session.data.language || 'uz';

  if (!msg.photo) {
    bot.sendMessage(chatId, messages[lang].carDocFrontRequest);
    return;
  }

  const fileId = msg.photo[msg.photo.length - 1].file_id;
  session.data.carDocumentFront = fileId;
  session.step = 'carDocBack';

  bot.sendMessage(chatId, messages[lang].carDocBackRequest);
}

async function handleCarDocBack(chatId, msg, session) {
  const lang = session.data.language || 'uz';

  if (!msg.photo) {
    bot.sendMessage(chatId, messages[lang].carDocBackRequest);
    return;
  }

  const fileId = msg.photo[msg.photo.length - 1].file_id;
  session.data.carDocumentBack = fileId;

  // Faqat cheklangan sug'urta turi uchun haydovchi qo'shish kerak
  if (session.data.insuranceType === 'cheklangan') {
    session.data.drivers = [];
    session.step = 'drivers';
    const keyboard = {
      keyboard: [[messages[lang].done]],
      resize_keyboard: true
    };
    bot.sendMessage(chatId, messages[lang].addDriversRequest, { reply_markup: keyboard });
  } else {
    await showConfirmation(chatId, session);
  }
}

async function handleDrivers(chatId, msg, session) {
  const lang = session.data.language || 'uz';

  if (msg.text === messages[lang].done) {
    if (session.data.drivers && session.data.drivers.length > 0) {
      await showConfirmation(chatId, session);
    } else {
      bot.sendMessage(chatId, 'Iltimos, kamida 1 ta haydovchi pasportini yuboring.');
    }
    return;
  }

  if (!msg.photo) {
    bot.sendMessage(chatId, 'Iltimos, haydovchi pasporti yoki ID karta rasmini yuboring.');
    return;
  }

  if (!session.data.drivers) {
    session.data.drivers = [];
  }

  if (session.data.drivers.length >= 5) {
    bot.sendMessage(chatId, 'Maksimal 5 ta haydovchi qo\'shish mumkin.');
    return;
  }

  const fileId = msg.photo[msg.photo.length - 1].file_id;
  session.data.drivers.push({ documentPhoto: fileId });

  bot.sendMessage(chatId, `Haydovchi ${session.data.drivers.length} qo'shildi. Yana qo'shish uchun rasm yuboring yoki "Tayyor" tugmasini bosing.`);
}

async function showConfirmation(chatId, session) {
  const lang = session.data.language || 'uz';

  const price = calculateInsurancePrice(
    session.data.region,
    session.data.carType,
    session.data.duration,
    session.data.insuranceType
  );

  session.data.price = price;

  const details = `
Telefon: ${session.data.phoneNumber}
Viloyat: ${session.data.region}
Avtomobil turi: ${session.data.carType}
Muddat: ${session.data.duration}
Sug'urta turi: ${session.data.insuranceType}
Haydovchilar soni: ${session.data.drivers ? session.data.drivers.length : 0}
  `.trim();

  const confirmationText = messages[lang].confirmationRequest
    .replace('{details}', details)
    .replace('{price}', price.toLocaleString());

  session.step = 'confirmation';

  const keyboard = {
    keyboard: [[messages[lang].yes], [messages[lang].no]],
    resize_keyboard: true,
    one_time_keyboard: true
  };

  bot.sendMessage(chatId, confirmationText, { reply_markup: keyboard });
}

async function handleConfirmation(chatId, text, session) {
  const lang = session.data.language || 'uz';

  if (text === messages[lang].yes) {
    const user = await User.findOne({ telegramId: chatId.toString() });

    // Get the next application number
    const lastApplication = await Application.findOne().sort({ applicationNumber: -1 });
    let nextApplicationNumber = 1;
    
    if (lastApplication && lastApplication.applicationNumber && !isNaN(lastApplication.applicationNumber)) {
      nextApplicationNumber = lastApplication.applicationNumber + 1;
    } else {
      // If no application with applicationNumber exists, count all applications
      const totalApplications = await Application.countDocuments();
      nextApplicationNumber = totalApplications + 1;
    }

    const application = new Application({
      userId: user._id,
      telegramId: chatId.toString(),
      applicationNumber: nextApplicationNumber,
      language: lang,
      phoneNumber: session.data.phoneNumber,
      region: session.data.region,
      carType: session.data.carType,
      duration: session.data.duration,
      insuranceType: session.data.insuranceType,
      carDocumentFront: session.data.carDocumentFront,
      carDocumentBack: session.data.carDocumentBack,
      drivers: session.data.drivers || [],
      price: session.data.price,
      status: 'yangi'
    });

    await application.save();
    session.data.applicationId = application._id.toString();

    // Send final keyboard with contact and resubmit options
    const finalKeyboard = {
      keyboard: [
        ['📞 Aloqa'],
        ['🔄 Qayta topshirish']
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    };

    bot.sendMessage(chatId, messages[lang].applicationSubmitted, { reply_markup: finalKeyboard });
    
    // Set session to final options instead of clearing
    session.step = 'final_options';
    session.data.applicationSubmitted = true;

  } else {
    clearSession(chatId);
    bot.sendMessage(chatId, 'Iltimos, /start tugmasini bosib qaytadan boshlang.');
  }
}

async function handlePaymentMethod(chatId, text, session) {
  const lang = session.data.language || 'uz';

  if (text === messages[lang].selfPayment) {
    session.data.paymentMethod = 'ozim';
    session.step = 'paymentProof';
    bot.sendMessage(chatId, messages[lang].paymentInstructionsSelf, { reply_markup: { remove_keyboard: true } });

  } else if (text === messages[lang].cardTransfer) {
    session.data.paymentMethod = 'kartaga';
    session.step = 'paymentProof';

    const settings = await Settings.findOne();
    let cardInfo = 'Karta ma\'lumotlari admin tomonidan qo\'shilmagan.';

    if (settings && settings.cardNumbers.length > 0) {
      const card = settings.cardNumbers[0];
      cardInfo = `Karta: ${card.cardNumber}\nEgasi: ${card.cardHolder}\nBank: ${card.bank}`;
    }

    const message = messages[lang].paymentInstructionsCard.replace('{cardInfo}', cardInfo);
    bot.sendMessage(chatId, message, { reply_markup: { remove_keyboard: true } });
  }
}

async function handlePaymentProof(chatId, msg, session) {
  const lang = session.data.language || 'uz';

  if (!msg.photo) {
    bot.sendMessage(chatId, 'Iltimos, to\'lov chekini rasm sifatida yuboring.');
    return;
  }

  const applicationId = session.data.applicationId;
  const application = await Application.findById(applicationId);

  if (application) {
    application.paymentMethod = session.data.paymentMethod;
    await application.save();
  }

  bot.sendMessage(chatId, messages[lang].waitingApproval);
  clearSession(chatId);
}

async function sendPaymentOptions(chatId, language) {
  const lang = language || 'uz';
  const keyboard = {
    keyboard: [
      [messages[lang].selfPayment],
      [messages[lang].cardTransfer]
    ],
    resize_keyboard: true,
    one_time_keyboard: true
  };

  bot.sendMessage(chatId, messages[lang].selectPaymentMethod, { reply_markup: keyboard });
}

async function sendDocument(chatId, documentPath, language) {
  const lang = language || 'uz';

  try {
    await bot.sendDocument(chatId, documentPath);
    bot.sendMessage(chatId, messages[lang].documentReceived);
  } catch (error) {
    console.error('Error sending document:', error);
  }
}

// New payment handling functions
async function handlePaymentOptions(chatId, text, session) {
  const lang = session.data.language || 'uz';

  if (text === 'To\'lovni o\'zim qilaman') {
    session.step = 'payment_self';
    session.data.paymentMethod = 'ozim';
    // Send document automatically
    if (session.data.documentPath) {
      await bot.sendDocument(chatId, session.data.documentPath);
      bot.sendMessage(chatId, 'Hujjat yuborildi. To\'lov qilgandan keyin chekni yuboring.');
    } else {
      bot.sendMessage(chatId, 'Iltimos, to\'lov chekini rasm yoki hujjat sifatida yuboring (PDF, JPG, PNG va boshqalar).');
    }
  } else if (text === 'Karta orqali to\'lov') {
    session.step = 'payment_card';
    session.data.paymentMethod = 'kartaga';
    // Send card information
    const cardInfo = session.data.cardInfo;
    const message = `Karta ma'lumotlari:\nKarta: ${cardInfo.cardNumber}\nEgasi: ${cardInfo.cardHolder}\nBank: ${cardInfo.bank}\n\nTo'lov qilgandan keyin chekni yuboring.`;
    bot.sendMessage(chatId, message);
  }
}

async function handlePaymentSelf(chatId, msg, session) {
  const lang = session.data.language || 'uz';

  let fileId = null;
  
  // Check for photo first
  if (msg.photo) {
    fileId = msg.photo[msg.photo.length - 1].file_id;
  }
  // Check for document (PDF, etc.)
  else if (msg.document) {
    fileId = msg.document.file_id;
  }
  // If neither photo nor document
  else {
    bot.sendMessage(chatId, 'Iltimos, to\'lov chekini rasm yoki hujjat sifatida yuboring (PDF, JPG, PNG va boshqalar).');
    return;
  }

  session.data.paymentProof = fileId;
  session.step = 'payment_confirmation';

  const keyboard = {
    keyboard: [['To\'lov qildim']],
    resize_keyboard: true,
    one_time_keyboard: true
  };

  bot.sendMessage(chatId, 'To\'lov cheki qabul qilindi. "To\'lov qildim" tugmasini bosing.', { reply_markup: keyboard });
}

async function handlePaymentCard(chatId, msg, session) {
  const lang = session.data.language || 'uz';

  let fileId = null;
  
  // Check for photo first
  if (msg.photo) {
    fileId = msg.photo[msg.photo.length - 1].file_id;
  }
  // Check for document (PDF, etc.)
  else if (msg.document) {
    fileId = msg.document.file_id;
  }
  // If neither photo nor document
  else {
    bot.sendMessage(chatId, 'Iltimos, to\'lov chekini rasm yoki hujjat sifatida yuboring (PDF, JPG, PNG va boshqalar).');
    return;
  }

  session.data.paymentProof = fileId;
  session.step = 'payment_confirmation';

  const keyboard = {
    keyboard: [['To\'lov qildim']],
    resize_keyboard: true,
    one_time_keyboard: true
  };

  bot.sendMessage(chatId, 'To\'lov cheki qabul qilindi. "To\'lov qildim" tugmasini bosing.', { reply_markup: keyboard });
}

async function handlePaymentConfirmation(chatId, text, session) {
  const lang = session.data.language || 'uz';

  if (text === 'To\'lov qildim') {
    // Update application status
    const Application = require('../models/Application');
    const application = await Application.findById(session.data.applicationId);
    
    if (application) {
      application.status = 'tekshirilmoqda';
      application.paymentProof = session.data.paymentProof;
      application.paymentMethod = session.data.paymentMethod;
      application.paymentVerified = true;
      application.updatedAt = new Date();
      await application.save();
    }

    bot.sendMessage(chatId, 'To\'lov qabul qilindi. Admin tomonidan tekshiriladi.', { reply_markup: { remove_keyboard: true } });
    clearSession(chatId);
  }
}

async function handleFinalOptions(chatId, text, session) {
  const lang = session.data.language || 'uz';

  if (text === '📞 Aloqa') {
    const contactKeyboard = {
      inline_keyboard: [
        [{ text: '📞 Aloqa', url: 'https://t.me/MNN1207' }]
      ]
    };
    bot.sendMessage(chatId, 'Biz bilan bog\'laning uchun mana bu nomer +998 88 147 74 47\ntelegram orqali esa: t.me/MNN1207', { reply_markup: contactKeyboard });
  } else if (text === '🔄 Qayta topshirish') {
    // Restart the application process
    clearSession(chatId);
    const newSession = getSession(chatId);
    newSession.step = 'language';

    const keyboard = {
      keyboard: [
        ['O\'zbek'],
        ['Русский'],
        ['Крилл']
      ],
      resize_keyboard: true,
      one_time_keyboard: true
    };

    bot.sendMessage(chatId, messages[lang].welcome, { reply_markup: keyboard });
  }
}

module.exports = {
  bot,
  sendPaymentOptions,
  sendDocument,
  getSession
};
