const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  cardNumbers: [{
    cardNumber: String,
    cardHolder: String,
    bank: String
  }],
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Settings', settingsSchema);
