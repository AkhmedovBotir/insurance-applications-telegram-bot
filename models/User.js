const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  telegramId: {
    type: String,
    required: true,
    unique: true
  },
  phoneNumber: String,
  language: {
    type: String,
    enum: ['uz', 'ru', 'uzk'],
    default: 'uz'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('User', userSchema);
