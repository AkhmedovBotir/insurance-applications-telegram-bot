const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  telegramId: {
    type: String,
    required: true
  },
  applicationNumber: {
    type: Number,
    unique: true
  },
  language: {
    type: String,
    enum: ['uz', 'ru', 'uzk'],
    default: 'uz'
  },
  phoneNumber: String,
  region: String,
  carType: {
    type: String,
    enum: ['yengil', 'yuk', 'maxsus']
  },
  duration: {
    type: String,
    enum: ['20kun', '6oy', '1yil', 'none']
  },
  insuranceType: {
    type: String,
    enum: ['cheklangan', 'cheklanmagan', 'none']
  },
  carDocumentFront: String,
  carDocumentBack: String,
  drivers: [{
    documentPhoto: String
  }],
  price: Number,
  status: {
    type: String,
    enum: ['yangi', 'tekshirilmoqda', 'tasdiqlangan', 'rad_etilgan'],
    default: 'yangi'
  },
  paymentMethod: {
    type: String,
    enum: ['ozim', 'kartaga', 'none'],
    default: 'none'
  },
  paymentVerified: {
    type: Boolean,
    default: false
  },
  documentSent: {
    type: Boolean,
    default: false
  },
  sentDocumentPath: String,
  paymentDocumentPath: String,
  selectedCardId: String,
  paymentProof: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Application', applicationSchema);
