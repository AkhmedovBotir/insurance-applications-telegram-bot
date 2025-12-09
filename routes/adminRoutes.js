const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const Admin = require('../models/Admin');
const Application = require('../models/Application');
const Settings = require('../models/Settings');
const authMiddleware = require('../middleware/auth');
const { bot, sendPaymentOptions, sendDocument, getSession } = require('../bot/bot');
const fs = require('fs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({ storage: storage });

router.get('/login', (req, res) => {
  if (req.session && req.session.adminId) {
    return res.redirect('/admin/dashboard');
  }
  res.render('admin/login', { error: null });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const admin = await Admin.findOne({ email });

    if (!admin) {
      return res.render('admin/login', { error: 'Email yoki parol noto\'g\'ri' });
    }

    const isMatch = await admin.comparePassword(password);

    if (!isMatch) {
      return res.render('admin/login', { error: 'Email yoki parol noto\'g\'ri' });
    }

    req.session.adminId = admin._id;
    res.redirect('/admin/dashboard');
  } catch (error) {
    console.error(error);
    res.render('admin/login', { error: 'Xatolik yuz berdi' });
  }
});

router.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/admin/login');
});

router.get('/dashboard', authMiddleware, async (req, res) => {
  try {
    const totalApplications = await Application.countDocuments();
    const newApplications = await Application.countDocuments({ status: 'yangi' });
    const approvedApplications = await Application.countDocuments({ status: 'tasdiqlangan' });
    
    // Calculate total revenue
    const applications = await Application.find({ status: 'tasdiqlangan' }).select('price').lean();
    const totalRevenue = applications.reduce((sum, app) => sum + (app.price || 0), 0);
    
    res.render('admin/dashboard', { 
      totalApplications,
      newApplications,
      approvedApplications,
      totalRevenue
    });
  } catch (error) {
    console.error(error);
    res.render('admin/dashboard', { 
      totalApplications: 0,
      newApplications: 0,
      approvedApplications: 0,
      totalRevenue: 0,
      error: 'Xatolik yuz berdi' 
    });
  }
});

router.get('/applications', authMiddleware, async (req, res) => {
  try {
    const applications = await Application.find().sort({ createdAt: -1 }).lean();
    res.render('admin/applications', { applications });
  } catch (error) {
    console.error(error);
    res.render('admin/applications', { applications: [], error: 'Xatolik yuz berdi' });
  }
});

router.get('/application/:id', authMiddleware, async (req, res) => {
  try {
    const application = await Application.findById(req.params.id).lean();
    
    // Get settings for card selection
    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings({ cardNumbers: [] });
      await settings.save();
    }
    
    // Convert MongoDB objects to plain objects for Handlebars
    const plainSettings = {
      _id: settings._id.toString(),
      cardNumbers: settings.cardNumbers.map(card => ({
        _id: card._id.toString(),
        cardNumber: card.cardNumber,
        cardHolder: card.cardHolder,
        bank: card.bank
      })),
      updatedAt: settings.updatedAt
    };
    
    res.render('admin/application', { application, settings: plainSettings });
  } catch (error) {
    console.error(error);
    res.redirect('/admin/dashboard');
  }
});

router.post('/application/:id/status', authMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    const application = await Application.findById(req.params.id);

    if (!application) {
      return res.status(404).json({ error: 'Ariza topilmadi' });
    }

    application.status = status;
    application.updatedAt = new Date();
    await application.save();

    if (status === 'tasdiqlangan') {
      const session = getSession(application.telegramId);
      session.step = 'payment';
      session.data.applicationId = application._id.toString();
      await sendPaymentOptions(application.telegramId, application.language);
    }

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Xatolik yuz berdi' });
  }
});

router.post('/application/:id/document', authMiddleware, upload.single('document'), async (req, res) => {
  try {
    const application = await Application.findById(req.params.id);

    if (!application) {
      return res.status(404).json({ error: 'Ariza topilmadi' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Hujjat yuklanmadi' });
    }

    application.documentSent = true;
    application.sentDocumentPath = req.file.path;
    await application.save();

    await sendDocument(application.telegramId, req.file.path, application.language);

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Xatolik yuz berdi' });
  }
});

router.get('/settings', authMiddleware, async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings({ cardNumbers: [] });
      await settings.save();
    }
    res.render('admin/settings', { settings });
  } catch (error) {
    console.error(error);
    res.render('admin/settings', { settings: null, error: 'Xatolik yuz berdi' });
  }
});

router.post('/settings/card', authMiddleware, async (req, res) => {
  try {
    const { cardNumber, cardHolder, bank } = req.body;

    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings({ cardNumbers: [] });
    }

    settings.cardNumbers.push({ cardNumber, cardHolder, bank });
    settings.updatedAt = new Date();
    await settings.save();

    res.json({ success: true, message: 'Karta muvaffaqiyatli qo\'shildi' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: 'Xatolik yuz berdi' });
  }
});

router.post('/settings/card/delete', authMiddleware, async (req, res) => {
  try {
    const { cardId } = req.body;
    
    const settings = await Settings.findOne();
    if (settings) {
      settings.cardNumbers = settings.cardNumbers.filter(card => card._id.toString() !== cardId);
      await settings.save();
    }
    res.json({ success: true, message: 'Karta muvaffaqiyatli o\'chirildi' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: 'Xatolik yuz berdi' });
  }
});

router.post('/settings/card/update', authMiddleware, async (req, res) => {
  try {
    const { cardId, cardNumber, cardHolder, bank } = req.body;
    
    const settings = await Settings.findOne();
    if (settings) {
      const cardIndex = settings.cardNumbers.findIndex(card => card._id.toString() === cardId);
      if (cardIndex !== -1) {
        settings.cardNumbers[cardIndex].cardNumber = cardNumber;
        settings.cardNumbers[cardIndex].cardHolder = cardHolder;
        settings.cardNumbers[cardIndex].bank = bank;
        await settings.save();
      }
    }
    res.json({ success: true, message: 'Karta muvaffaqiyatli yangilandi' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: 'Xatolik yuz berdi' });
  }
});

// Payment verification with options
router.post('/application/:id/payment-verify-with-options', authMiddleware, upload.single('document'), async (req, res) => {
  try {
    const application = await Application.findById(req.params.id);
    const { cardId } = req.body;

    if (!application) {
      return res.status(404).json({ error: 'Ariza topilmadi' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Hujjat yuklanmadi' });
    }

    if (!cardId) {
      return res.status(400).json({ error: 'Karta tanlanmadi' });
    }

    // Get card information
    const settings = await Settings.findOne();
    const selectedCard = settings.cardNumbers.find(card => card._id.toString() === cardId);
    
    if (!selectedCard) {
      return res.status(404).json({ error: 'Karta topilmadi' });
    }

    // Update application
    application.paymentVerified = true;
    application.paymentDocumentPath = req.file.path;
    application.selectedCardId = cardId;
    application.updatedAt = new Date();
    await application.save();

    // Send payment options to user via bot
    const session = getSession(application.telegramId);
    session.step = 'payment_options';
    session.data.applicationId = application._id.toString();
    session.data.documentPath = req.file.path;
    session.data.cardInfo = {
      cardNumber: selectedCard.cardNumber,
      cardHolder: selectedCard.cardHolder,
      bank: selectedCard.bank
    };

    // Send payment options message
    const lang = application.language || 'uz';
    const keyboard = {
      keyboard: [
        ['To\'lovni o\'zim qilaman'],
        ['Karta orqali to\'lov']
      ],
      resize_keyboard: true,
      one_time_keyboard: true
    };

    await bot.sendMessage(application.telegramId, 'To\'lov usulini tanlang:', { reply_markup: keyboard });

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Xatolik yuz berdi' });
  }
});

// Route to serve Telegram files
router.get('/telegram-file/:fileId', authMiddleware, async (req, res) => {
  try {
    const { fileId } = req.params;
    
    // Get file info from Telegram
    const fileInfo = await bot.getFile(fileId);
    const fileUrl = `https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${fileInfo.file_path}`;
    
    // Set appropriate headers
    res.set({
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=3600'
    });
    
    // Stream the file from Telegram
    const https = require('https');
    https.get(fileUrl, (telegramRes) => {
      telegramRes.pipe(res);
    }).on('error', (error) => {
      console.error('Error fetching file from Telegram:', error);
      res.status(404).send('File not found');
    });
    
  } catch (error) {
    console.error('Error serving Telegram file:', error);
    res.status(404).send('File not found');
  }
});

module.exports = router;
