const Teacher = require('../models/Teacher');
const Student = require('../models/Student');
const Standard = require('../models/Standard');
const Division = require('../models/Division');
const Attendance = require('../models/Attendance');

// @desc    Get admin dashboard stats
// @route   GET /api/dashboard/admin
// @access  Admin
exports.getAdminDashboard = async (req, res, next) => {
  try {
    // Basic counts
    const totalTeachers = await Teacher.countDocuments();
    const totalStudents = await Student.countDocuments({ status: 'active' });
    const totalBoys = await Student.countDocuments({ status: 'active', gender: 'male' });
    const totalGirls = await Student.countDocuments({ status: 'active', gender: 'female' });
    const totalStandards = await Standard.countDocuments();
    const totalDivisions = await Division.countDocuments();

    // Today's attendance
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayAttendance = await Attendance.find({
      date: { $gte: today, $lt: tomorrow }
    });

    let presentToday = 0;
    let absentToday = 0;
    let leaveToday = 0;
    let boysPresentToday = 0;
    let boysAbsentToday = 0;
    let girlsPresentToday = 0;
    let girlsAbsentToday = 0;

    todayAttendance.forEach(att => {
      presentToday += att.totalPresent;
      absentToday += att.totalAbsent;
      leaveToday += att.totalLeave;

      boysPresentToday += att.boysPresent || att.records.filter(r => (r.gender === 'male' || !r.gender) && r.status === 'present').length;
      boysAbsentToday += att.boysAbsent || att.records.filter(r => (r.gender === 'male' || !r.gender) && r.status === 'absent').length;

      girlsPresentToday += att.girlsPresent || att.records.filter(r => r.gender === 'female' && r.status === 'present').length;
      girlsAbsentToday += att.girlsAbsent || att.records.filter(r => r.gender === 'female' && r.status === 'absent').length;
    });

    const totalMarked = presentToday + absentToday + leaveToday;
    const attendancePercentage = totalMarked > 0
      ? Math.round((presentToday / totalMarked) * 100)
      : 0;

    // Monthly attendance data (last 6 months)
    const monthlyData = [];
    for (let i = 5; i >= 0; i--) {
      const monthStart = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const monthEnd = new Date(today.getFullYear(), today.getMonth() - i + 1, 0, 23, 59, 59);

      const monthAttendance = await Attendance.find({
        date: { $gte: monthStart, $lte: monthEnd }
      });

      let monthPresent = 0;
      let monthTotal = 0;

      monthAttendance.forEach(att => {
        monthPresent += att.totalPresent;
        monthTotal += att.totalPresent + att.totalAbsent + att.totalLeave;
      });

      monthlyData.push({
        month: monthStart.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        percentage: monthTotal > 0 ? Math.round((monthPresent / monthTotal) * 100) : 0,
        present: monthPresent,
        total: monthTotal
      });
    }

    // Standard-wise attendance (for current month)
    const currentMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const standards = await Standard.find().sort({ name: 1 });
    const standardWiseData = [];

    for (const std of standards) {
      const stdAttendance = await Attendance.find({
        standard: std._id,
        date: { $gte: currentMonthStart, $lte: today }
      });

      let stdPresent = 0;
      let stdTotal = 0;

      stdAttendance.forEach(att => {
        stdPresent += att.totalPresent;
        stdTotal += att.totalPresent + att.totalAbsent + att.totalLeave;
      });

      standardWiseData.push({
        standard: std.name,
        percentage: stdTotal > 0 ? Math.round((stdPresent / stdTotal) * 100) : 0
      });
    }

    // Teacher-wise attendance (for current month)
    const teachers = await Teacher.find({ status: 'active' });
    const teacherWiseData = [];

    for (const teacher of teachers) {
      const tAttendance = await Attendance.find({
        teacher: teacher._id,
        date: { $gte: currentMonthStart, $lte: today }
      });

      let tPresent = 0;
      let tTotal = 0;

      tAttendance.forEach(att => {
        tPresent += att.totalPresent;
        tTotal += att.totalPresent + att.totalAbsent + att.totalLeave;
      });

      teacherWiseData.push({
        teacher: teacher.fullName,
        percentage: tTotal > 0 ? Math.round((tPresent / tTotal) * 100) : 0,
        classesHandled: teacher.assignedClasses.length
      });
    }

    res.json({
      success: true,
      data: {
        totalTeachers,
        totalStudents,
        totalBoys,
        totalGirls,
        totalStandards,
        totalDivisions,
        attendancePercentage,
        presentToday,
        absentToday,
        leaveToday,
        boysPresentToday,
        boysAbsentToday,
        girlsPresentToday,
        girlsAbsentToday,
        monthlyData,
        standardWiseData,
        teacherWiseData
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get teacher dashboard stats
// @route   GET /api/dashboard/teacher
// @access  Teacher
exports.getTeacherDashboard = async (req, res, next) => {
  try {
    const teacher = await Teacher.findById(req.user._id)
      .populate('assignedClasses.standard assignedClasses.division');

    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher not found' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get total students across assigned classes
    let totalStudents = 0;
    let totalBoys = 0;
    let totalGirls = 0;
    const classDetails = [];
    let attendancePending = 0;
    let attendanceCompleted = 0;

    for (const cls of teacher.assignedClasses) {
      const studentCount = await Student.countDocuments({
        standard: cls.standard._id,
        division: cls.division._id,
        status: 'active'
      });
      const boysCount = await Student.countDocuments({
        standard: cls.standard._id,
        division: cls.division._id,
        status: 'active',
        gender: 'male'
      });
      const girlsCount = await Student.countDocuments({
        standard: cls.standard._id,
        division: cls.division._id,
        status: 'active',
        gender: 'female'
      });

      totalStudents += studentCount;
      totalBoys += boysCount;
      totalGirls += girlsCount;

      // Check if attendance is done for today
      const todayAtt = await Attendance.findOne({
        date: { $gte: today, $lt: tomorrow },
        standard: cls.standard._id,
        division: cls.division._id,
        teacher: req.user._id
      });

      const isDone = !!todayAtt;
      if (isDone) attendanceCompleted++;
      else attendancePending++;

      classDetails.push({
        standard: cls.standard,
        division: cls.division,
        studentCount,
        boysCount,
        girlsCount,
        attendanceDone: isDone
      });
    }

    // Today's attendance stats
    const todayAttendance = await Attendance.find({
      date: { $gte: today, $lt: tomorrow },
      teacher: req.user._id
    });

    let presentToday = 0;
    let absentToday = 0;
    let boysPresentToday = 0;
    let boysAbsentToday = 0;
    let girlsPresentToday = 0;
    let girlsAbsentToday = 0;
    let totalMarked = 0;

    todayAttendance.forEach(att => {
      presentToday += att.totalPresent;
      absentToday += att.totalAbsent;
      totalMarked += att.totalPresent + att.totalAbsent + att.totalLeave;

      boysPresentToday += att.boysPresent || att.records.filter(r => (r.gender === 'male' || !r.gender) && r.status === 'present').length;
      boysAbsentToday += att.boysAbsent || att.records.filter(r => (r.gender === 'male' || !r.gender) && r.status === 'absent').length;

      girlsPresentToday += att.girlsPresent || att.records.filter(r => r.gender === 'female' && r.status === 'present').length;
      girlsAbsentToday += att.girlsAbsent || att.records.filter(r => r.gender === 'female' && r.status === 'absent').length;
    });

    const attendancePercentage = totalMarked > 0
      ? Math.round((presentToday / totalMarked) * 100)
      : 0;

    res.json({
      success: true,
      data: {
        assignedClasses: classDetails,
        totalStudents,
        totalBoys,
        totalGirls,
        attendancePending,
        attendanceCompleted,
        totalClasses: teacher.assignedClasses.length,
        attendancePercentage,
        presentToday,
        absentToday,
        boysPresentToday,
        boysAbsentToday,
        girlsPresentToday,
        girlsAbsentToday,
        totalMarkedToday: totalMarked
      }
    });
  } catch (error) {
    next(error);
  }
};
