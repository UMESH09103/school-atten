const mongoose = require('mongoose');

const attendanceRecordSchema = new mongoose.Schema({
  rollNumber: { type: String },
  studentName: { type: String },
  gender: { type: String, enum: ['male', 'female', 'other'], default: 'male' },
  status: { type: String, enum: ['present', 'absent', 'leave'], default: 'present' }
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
  totalBoys: {
    type: Number,
    default: 0
  },
  totalGirls: {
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
  },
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
  records: [attendanceRecordSchema]
}, {
  timestamps: true
});

// Unique index to prevent duplicate entries for same class & date
attendanceSchema.index({ date: 1, standard: 1, division: 1 }, { unique: true });
// Speed up teacher-based queries (teacher dashboard, reports)
attendanceSchema.index({ teacher: 1, date: 1 });
// Speed up date range queries (admin dashboard, monthly stats)
attendanceSchema.index({ date: 1 });
// Speed up standard-based queries
attendanceSchema.index({ standard: 1, date: 1 });

// Pre-save hook: auto-calculate totals if records are provided, or use numeric values if records is empty
attendanceSchema.pre('save', function (next) {
  if (this.records && this.records.length > 0) {
    this.totalPresent = this.records.filter(r => r.status === 'present').length;
    this.totalAbsent = this.records.filter(r => r.status === 'absent').length;
    this.totalLeave = this.records.filter(r => r.status === 'leave').length;

    this.boysPresent = this.records.filter(r => (r.gender === 'male' || !r.gender) && r.status === 'present').length;
    this.boysAbsent = this.records.filter(r => (r.gender === 'male' || !r.gender) && r.status === 'absent').length;

    this.girlsPresent = this.records.filter(r => r.gender === 'female' && r.status === 'present').length;
    this.girlsAbsent = this.records.filter(r => r.gender === 'female' && r.status === 'absent').length;
  } else {
    this.totalPresent = (this.boysPresent || 0) + (this.girlsPresent || 0);
    this.totalAbsent = (this.boysAbsent || 0) + (this.girlsAbsent || 0);
  }
  next();
});

module.exports = mongoose.model('Attendance', attendanceSchema);
