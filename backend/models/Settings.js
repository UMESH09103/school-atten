const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  schoolName: {
    type: String,
    default: 'My School'
  },
  schoolLogo: {
    type: String,
    default: ''
  },
  academicYear: {
    type: String,
    default: '2026-2027'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Settings', settingsSchema);
