const mongoose = require('mongoose');
require('dotenv').config();
const Admin = require('../models/Admin');

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB connected');

    const existingAdmin = await Admin.findOne({ email: 'admin@insurance.uz' });

    if (existingAdmin) {
      console.log('Admin already exists!');
      process.exit(0);
    }

    const admin = new Admin({
      email: 'admin@insurance.uz',
      password: 'admin123'
    });

    await admin.save();

    console.log('Admin created successfully!');
    console.log('Email: admin@insurance.uz');
    console.log('Password: admin123');

    process.exit(0);
  } catch (error) {
    console.error('Error creating admin:', error);
    process.exit(1);
  }
}

createAdmin();
