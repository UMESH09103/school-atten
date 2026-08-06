const Attendance = require('../models/Attendance');
const Teacher = require('../models/Teacher');

// Helper to keep Teacher's assigned class strength in sync whenever attendance is submitted/customized
const syncTeacherClassStrength = async (teacherId, standardId, divisionId, boys, girls) => {
  try {
    if (!teacherId || !standardId || !divisionId) return;
    const teacherDoc = await Teacher.findById(teacherId);
    if (teacherDoc && teacherDoc.assignedClasses) {
      let updated = false;
      teacherDoc.assignedClasses.forEach(ac => {
        const sId = ac.standard?._id?.toString() || ac.standard?.toString();
        const dId = ac.division?._id?.toString() || ac.division?.toString();
        if (sId === standardId.toString() && dId === divisionId.toString()) {
          ac.boysCount = parseInt(boys) || 0;
          ac.girlsCount = parseInt(girls) || 0;
          updated = true;
        }
      });
      if (updated) {
        await teacherDoc.save();
      }
    }
  } catch (err) {
    console.error('Failed to sync teacher class strength:', err.message);
  }
};

// @desc    Submit attendance
// @route   POST /api/attendance
// @access  Teacher
exports.submitAttendance = async (req, res, next) => {
  try {
    const {
      date, standard, division,
      totalBoys = 0, totalGirls = 0,
      boysPresent = 0, boysAbsent = 0,
      girlsPresent = 0, girlsAbsent = 0,
      totalPresent = 0, totalAbsent = 0, totalLeave = 0,
      records = []
    } = req.body;

    // Normalize date to start of day
    const attendanceDate = new Date(date);
    attendanceDate.setHours(0, 0, 0, 0);

    // Sync class strength with Teacher document
    await syncTeacherClassStrength(req.user._id, standard, division, totalBoys, totalGirls);

    // Check for duplicate attendance
    const existing = await Attendance.findOne({
      date: attendanceDate,
      standard,
      division
    });

    if (existing) {
      existing.totalBoys = parseInt(totalBoys) || 0;
      existing.totalGirls = parseInt(totalGirls) || 0;
      existing.boysPresent = parseInt(boysPresent) || 0;
      existing.boysAbsent = parseInt(boysAbsent) || 0;
      existing.girlsPresent = parseInt(girlsPresent) || 0;
      existing.girlsAbsent = parseInt(girlsAbsent) || 0;
      existing.totalPresent = (parseInt(boysPresent) || 0) + (parseInt(girlsPresent) || 0);
      existing.totalAbsent = (parseInt(boysAbsent) || 0) + (parseInt(girlsAbsent) || 0);
      existing.totalLeave = parseInt(totalLeave) || 0;
      if (records) existing.records = records;

      await existing.save();
      const populated = await Attendance.findById(existing._id).populate('standard division teacher', 'name fullName');
      return res.json({ success: true, message: 'Attendance updated successfully', data: populated });
    }

    const calculatedTotalPresent = (parseInt(boysPresent) || 0) + (parseInt(girlsPresent) || 0);
    const calculatedTotalAbsent = (parseInt(boysAbsent) || 0) + (parseInt(girlsAbsent) || 0);

    const attendance = await Attendance.create({
      date: attendanceDate,
      standard,
      division,
      teacher: req.user._id,
      totalBoys: parseInt(totalBoys) || 0,
      totalGirls: parseInt(totalGirls) || 0,
      boysPresent: parseInt(boysPresent) || 0,
      boysAbsent: parseInt(boysAbsent) || 0,
      girlsPresent: parseInt(girlsPresent) || 0,
      girlsAbsent: parseInt(girlsAbsent) || 0,
      totalPresent: calculatedTotalPresent,
      totalAbsent: calculatedTotalAbsent,
      totalLeave: parseInt(totalLeave) || 0,
      records
    });

    const populated = await Attendance.findById(attendance._id)
      .populate('standard division teacher', 'name fullName');

    res.status(201).json({ success: true, data: populated });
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
      .populate('standard division teacher', 'name fullName');

    if (!attendance) {
      return res.status(404).json({ success: false, message: 'Attendance not found' });
    }

    res.json({ success: true, data: attendance });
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

    if (req.user.role === 'teacher' && attendance.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this attendance'
      });
    }

    const {
      totalBoys, totalGirls,
      boysPresent, boysAbsent,
      girlsPresent, girlsAbsent,
      totalLeave, records
    } = req.body;

    if (totalBoys !== undefined) attendance.totalBoys = parseInt(totalBoys) || 0;
    if (totalGirls !== undefined) attendance.totalGirls = parseInt(totalGirls) || 0;
    if (boysPresent !== undefined) attendance.boysPresent = parseInt(boysPresent) || 0;
    if (boysAbsent !== undefined) attendance.boysAbsent = parseInt(boysAbsent) || 0;
    if (girlsPresent !== undefined) attendance.girlsPresent = parseInt(girlsPresent) || 0;
    if (girlsAbsent !== undefined) attendance.girlsAbsent = parseInt(girlsAbsent) || 0;
    if (totalLeave !== undefined) attendance.totalLeave = parseInt(totalLeave) || 0;

    attendance.totalPresent = (attendance.boysPresent || 0) + (attendance.girlsPresent || 0);
    attendance.totalAbsent = (attendance.boysAbsent || 0) + (attendance.girlsAbsent || 0);

    if (records) attendance.records = records;

    await attendance.save();

    // Sync class strength with Teacher document
    await syncTeacherClassStrength(attendance.teacher, attendance.standard, attendance.division, attendance.totalBoys, attendance.totalGirls);

    const populated = await Attendance.findById(attendance._id)
      .populate('standard division teacher', 'name fullName');

    res.json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete attendance record
// @route   DELETE /api/attendance/:id
// @access  Admin
exports.deleteAttendance = async (req, res, next) => {
  try {
    const attendance = await Attendance.findById(req.params.id);

    if (!attendance) {
      return res.status(404).json({ success: false, message: 'Attendance not found' });
    }

    await Attendance.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: 'Attendance record deleted' });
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

    res.json({
      success: true,
      exists: false,
      data: null
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get attendance history
// @route   GET /api/attendance/history
// @access  Teacher / Admin
exports.getAttendanceHistory = async (req, res, next) => {
  try {
    const { standard, division, startDate, endDate, page = 1, limit = 20 } = req.query;
    let query = {};

    if (req.user.role === 'teacher') {
      query.teacher = req.user._id;
    }

    if (standard) query.standard = standard;
    if (division) query.division = division;

    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.date.$lte = end;
      }
    }

    const total = await Attendance.countDocuments(query);
    const history = await Attendance.find(query)
      .populate('standard division teacher', 'name fullName')
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      success: true,
      count: history.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: history
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get class-wise attendance summary for Admin (date + optional standard & division)
// @route   GET /api/attendance/class-summary
// @access  Admin
exports.getClassWiseSummary = async (req, res, next) => {
  try {
    const { date, standard, division } = req.query;

    const targetDate = date ? new Date(date) : new Date();
    targetDate.setHours(0, 0, 0, 0);
    const nextDate = new Date(targetDate);
    nextDate.setDate(nextDate.getDate() + 1);

    // Fetch teachers with assigned classes
    const teachersList = await Teacher.find().populate('assignedClasses.standard assignedClasses.division');

    // Fetch attendance for target date
    const attendanceRecords = await Attendance.find({
      date: { $gte: targetDate, $lt: nextDate }
    }).populate('standard division teacher', 'name fullName');

    const classKeys = new Set();
    const activeClasses = [];

    // 1. Collect all active classes assigned to teachers
    teachersList.forEach(t => {
      if (t.assignedClasses && Array.isArray(t.assignedClasses)) {
        t.assignedClasses.forEach(ac => {
          if (ac.standard && ac.division) {
            const stdId = ac.standard._id?.toString() || ac.standard.toString();
            const divId = ac.division._id?.toString() || ac.division.toString();
            const key = `${stdId}-${divId}`;

            if (!classKeys.has(key)) {
              classKeys.add(key);
              activeClasses.push({
                standard: ac.standard,
                division: ac.division,
                teacher: t,
                boysCount: parseInt(ac.boysCount) || 0,
                girlsCount: parseInt(ac.girlsCount) || 0
              });
            }
          }
        });
      }
    });

    // 2. Include any class that has an attendance record submitted for this date
    attendanceRecords.forEach(att => {
      if (att.standard && att.division) {
        const stdId = att.standard._id?.toString() || att.standard.toString();
        const divId = att.division._id?.toString() || att.division.toString();
        const key = `${stdId}-${divId}`;

        if (!classKeys.has(key)) {
          classKeys.add(key);
          activeClasses.push({
            standard: att.standard,
            division: att.division,
            teacher: att.teacher || null,
            boysCount: att.totalBoys || 0,
            girlsCount: att.totalGirls || 0
          });
        }
      }
    });

    // 3. Apply standard / division filters if requested
    let filteredList = activeClasses;
    if (standard) {
      filteredList = filteredList.filter(c => (c.standard._id?.toString() || c.standard.toString()) === standard.toString());
    }
    if (division) {
      filteredList = filteredList.filter(c => (c.division._id?.toString() || c.division.toString()) === division.toString());
    }

    const result = [];
    for (const item of filteredList) {
      const stdId = item.standard._id?.toString() || item.standard.toString();
      const divId = item.division._id?.toString() || item.division.toString();

      const att = attendanceRecords.find(a =>
        (a.standard?._id?.toString() || a.standard?.toString()) === stdId &&
        (a.division?._id?.toString() || a.division?.toString()) === divId
      );

      const totalBoys = att ? att.totalBoys : item.boysCount;
      const totalGirls = att ? att.totalGirls : item.girlsCount;

      result.push({
        standard: item.standard,
        division: item.division,
        teacher: att?.teacher || item.teacher || null,
        isSubmitted: !!att,
        attendance: att || null,
        totalBoys,
        totalGirls,
        totalStudents: totalBoys + totalGirls,
        boysPresent: att ? att.boysPresent : 0,
        boysAbsent: att ? att.boysAbsent : 0,
        girlsPresent: att ? att.girlsPresent : 0,
        girlsAbsent: att ? att.girlsAbsent : 0,
        totalPresent: att ? att.totalPresent : 0,
        totalAbsent: att ? att.totalAbsent : 0
      });
    }

    // Calculate summary & pending statistics
    const pendingClasses = [];
    const summary = {
      secondary: { enrolledBoys: 0, enrolledGirls: 0, enrolledTotal: 0, presentBoys: 0, presentGirls: 0, presentTotal: 0, absentBoys: 0, absentGirls: 0, absentTotal: 0 },
      higherSecondary: { enrolledBoys: 0, enrolledGirls: 0, enrolledTotal: 0, presentBoys: 0, presentGirls: 0, presentTotal: 0, absentBoys: 0, absentGirls: 0, absentTotal: 0 },
      totalSchool: { enrolledBoys: 0, enrolledGirls: 0, enrolledTotal: 0, presentBoys: 0, presentGirls: 0, presentTotal: 0, absentBoys: 0, absentGirls: 0, absentTotal: 0 }
    };

    result.forEach(item => {
      const stdName = String(item.standard?.name || '').trim();
      const divName = String(item.division?.name || '').trim();
      const isCollege = /^(11|12)/.test(stdName);
      const targetGroup = isCollege ? summary.higherSecondary : summary.secondary;

      if (!item.isSubmitted) {
        pendingClasses.push(`${stdName}-${divName}`);
      }

      targetGroup.enrolledBoys += item.totalBoys || 0;
      targetGroup.enrolledGirls += item.totalGirls || 0;
      targetGroup.enrolledTotal += item.totalStudents || 0;

      summary.totalSchool.enrolledBoys += item.totalBoys || 0;
      summary.totalSchool.enrolledGirls += item.totalGirls || 0;
      summary.totalSchool.enrolledTotal += item.totalStudents || 0;

      if (item.isSubmitted) {
        targetGroup.presentBoys += item.boysPresent || 0;
        targetGroup.presentGirls += item.girlsPresent || 0;
        targetGroup.presentTotal += item.totalPresent || 0;

        targetGroup.absentBoys += item.boysAbsent || 0;
        targetGroup.absentGirls += item.girlsAbsent || 0;
        targetGroup.absentTotal += item.totalAbsent || 0;

        summary.totalSchool.presentBoys += item.boysPresent || 0;
        summary.totalSchool.presentGirls += item.girlsPresent || 0;
        summary.totalSchool.presentTotal += item.totalPresent || 0;

        summary.totalSchool.absentBoys += item.boysAbsent || 0;
        summary.totalSchool.absentGirls += item.girlsAbsent || 0;
        summary.totalSchool.absentTotal += item.totalAbsent || 0;
      }
    });

    res.json({
      success: true,
      date: targetDate.toISOString().split('T')[0],
      count: result.length,
      pendingCount: pendingClasses.length,
      pendingClasses,
      summary,
      data: result
    });
  } catch (error) {
    next(error);
  }
};
