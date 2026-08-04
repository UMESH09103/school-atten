const mongoose = require('mongoose');

const attendanceRecordSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  rollNumber: {
    type: String,
    required: true
  },
  studentName: {
    type: String,
    required: true
  },
  gender: {
    type: String,
    enum: ['male', 'female', 'other'],
    default: 'male'
  },
  status: {
    type: String,
    enum: ['present', 'absent', 'leave'],
    required: true,
    default: 'present'
  }
});

const attendanceSchema = new mongoose.Schema({
  date: {
    type: Date,
    required: [true, 'Date is required']
  },
  standard: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Standard',
    required: [true, 'Standard is required']
  },
  division: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Division',
    required: [true, 'Division is required']
  },
  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Teacher',
    required: [true, 'Teacher is required']
  },
  records: [attendanceRecordSchema],
  totalPresent: {
    type: Number,
    default: 0
  },
  totalAbsent: {
    type: Number,
    default: 0
  },
  totalLeave: {
    type: Number,
    default: 0
  },
  boysPresent: {
    type: Number,
    default: 0
  },
  boysAbsent: {
    type: Number,
    default: 0
  },
  girlsPresent: {
    type: Number,
    default: 0
  },
  girlsAbsent: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Prevent duplicate attendance for the same date, standard, and division
attendanceSchema.index({ date: 1, standard: 1, division: 1 }, { unique: true });

// Pre-save hook to calculate totals including gender breakdown
attendanceSchema.pre('save', function (next) {
  this.totalPresent = this.records.filter(r => r.status === 'present').length;
  this.totalAbsent = this.records.filter(r => r.status === 'absent').length;
  this.totalLeave = this.records.filter(r => r.status === 'leave').length;

  this.boysPresent = this.records.filter(r => (r.gender === 'male' || !r.gender) && r.status === 'present').length;
  this.boysAbsent = this.records.filter(r => (r.gender === 'male' || !r.gender) && r.status === 'absent').length;

  this.girlsPresent = this.records.filter(r => r.gender === 'female' && r.status === 'present').length;
  this.girlsAbsent = this.records.filter(r => r.gender === 'female' && r.status === 'absent').length;

  next();
});

module.exports = mongoose.model('Attendance', attendanceSchema);
