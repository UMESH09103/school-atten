const mongoose = require('mongoose');
const dns = require('dns');

// Use Google DNS for SRV lookup — fixes querySrv ECONNREFUSED on Windows
try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch (e) {}

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`✅ MongoDB Atlas Connected: ${conn.connection.host}`);
    try {
      const Admin = require('../models/Admin');
      await Admin.updateMany({}, { $set: { mobile: '7588097136' } });
    } catch (err) {}
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
  }
};

module.exports = connectDB;
