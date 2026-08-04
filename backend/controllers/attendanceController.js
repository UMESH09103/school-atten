const Attendance = require('../models/Attendance');
const Student = require('../models/Student');

// @desc    Submit attendance
// @route   POST /api/attendance
// @access  Teacher
exports.submitAttendance = async (req, res, next) => {
  try {
    const { date, standard, division, records } = req.body;

    // Normalize the date to start of day
    const attendanceDate = new Date(date);
    attendanceDate.setHours(0, 0, 0, 0);

    // Check for duplicate attendance
    const existing = await Attendance.findOne({
      date: attendanceDate,
      standard,
      division
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Attendance already submitted for this date and class. Please update instead.',
        attendanceId: existing._id
      });
    }

    const attendance = await Attendance.create({
      date: attendanceDate,
      standard,
      division,
      teacher: req.user._id,
      records
    });

    const populated = await Attendance.findById(attendance._id)
      .populate('standard division teacher', 'name fullName');

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @desc    Update attendance
// @route   PUT /api/attendance/:id
// @access  Teacher
exports.updateAttendance = async (req, res, next) => {
  try {
    const attendance = await Attendance.findById(req.params.id);

    if (!attendance) {
      return res.status(404).json({
        success: false,
        message: 'Attendance not found'
      });
    }

    // Only allow the teacher who submitted or admin to update
    if (req.user.role === 'teacher' && attendance.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this attendance'
      });
    }

    attendance.records = req.body.records;
    await attendance.save();

    const populated = await Attendance.findById(attendance._id)
      .populate('standard division teacher', 'name fullName');

    res.json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @desc    Check if attendance exists
// @route   GET /api/attendance/check
// @access  Teacher
exports.checkAttendance = async (req, res, next) => {
  try {
    const { date, standard, division } = req.query;

    const attendanceDate = new Date(date);
    attendanceDate.setHours(0, 0, 0, 0);

    const attendance = await Attendance.findOne({
      date: attendanceDate,
      standard,
      division
    }).populate('standard division teacher', 'name fullName');

    if (attendance) {
      return res.json({
        success: true,
        exists: true,
        data: attendance
      });
    }

    res.json({ success: true, exists: false });
  } catch (error) {
    next(error);
  }
};

// @desc    Get attendance history
// @route   GET /api/attendance/history
// @access  Teacher
exports.getAttendanceHistory = async (req, res, next) => {
  try {
    const { standard, division, startDate, endDate, page = 1, limit = 20 } = req.query;
    let query = {};

    // If teacher, restrict to their assigned classes
    if (req.user.role === 'teacher') {
      query.teacher = req.user._id;
    }

    if (standard) query.standard = standard;
    if (division) query.division = division;

    if (startDate || endDate) {
      query.date = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        query.date.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.date.$lte = end;
      }
    }

    const total = await Attendance.countDocuments(query);
    const attendance = await Attendance.find(query)
      .populate('standard division teacher', 'name fullName')
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      success: true,
      count: attendance.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: attendance
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single attendance record
// @route   GET /api/attendance/:id
// @access  Teacher / Admin
exports.getAttendance = async (req, res, next) => {
  try {
    const attendance = await Attendance.findById(req.params.id)
      .populate('standard division teacher', 'name fullName')
      .populate('records.student', 'rollNumber name');

    if (!attendance) {
      return res.status(404).json({
        success: false,
        message: 'Attendance not found'
      });
    }

    res.json({ success: true, data: attendance });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete attendance
// @route   DELETE /api/attendance/:id
// @access  Admin
exports.deleteAttendance = async (req, res, next) => {
  try {
    const attendance = await Attendance.findById(req.params.id);

    if (!attendance) {
      return res.status(404).json({
        success: false,
        message: 'Attendance not found'
      });
    }

    await Attendance.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Attendance deleted successfully' });
  } catch (error) {
    next(error);
  }
};
