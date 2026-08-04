const Attendance = require('../models/Attendance');
const ExcelJS = require('exceljs');

// @desc    Get reports with filters
// @route   GET /api/reports
// @access  Admin
exports.getReports = async (req, res, next) => {
  try {
    const { startDate, endDate, standard, division, teacher, page = 1, limit = 50 } = req.query;
    let query = {};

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

    if (standard) query.standard = standard;
    if (division) query.division = division;
    if (teacher) query.teacher = teacher;

    const total = await Attendance.countDocuments(query);
    const attendance = await Attendance.find(query)
      .populate('standard division teacher', 'name fullName')
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    // Calculate summary
    let totalPresent = 0;
    let totalAbsent = 0;
    let totalLeave = 0;

    const allRecords = await Attendance.find(query);
    allRecords.forEach(att => {
      totalPresent += att.totalPresent || 0;
      totalAbsent += att.totalAbsent || 0;
      totalLeave += att.totalLeave || 0;
    });

    const totalMarked = totalPresent + totalAbsent + totalLeave;
    const calcPercentage = totalMarked > 0 ? Math.round((totalPresent / totalMarked) * 100) : 0;

    res.json({
      success: true,
      count: attendance.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      summary: {
        totalPresent,
        totalAbsent,
        totalLeave,
        totalMarked,
        percentage: calcPercentage,
        attendancePercentage: calcPercentage
      },
      data: attendance
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Export report to Excel
// @route   GET /api/reports/export/excel
// @access  Admin
exports.exportExcel = async (req, res, next) => {
  try {
    const { startDate, endDate, standard, division, teacher } = req.query;
    let query = {};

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

    if (standard) query.standard = standard;
    if (division) query.division = division;
    if (teacher) query.teacher = teacher;

    const attendance = await Attendance.find(query)
      .populate('standard division teacher', 'name fullName')
      .sort({ date: -1 });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Attendance Report');

    worksheet.columns = [
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Standard', key: 'standard', width: 12 },
      { header: 'Division', key: 'division', width: 12 },
      { header: 'Teacher', key: 'teacher', width: 25 },
      { header: 'Roll No', key: 'rollNumber', width: 12 },
      { header: 'Student Name', key: 'studentName', width: 25 },
      { header: 'Status', key: 'status', width: 12 }
    ];

    // Style header
    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: '4F46E5' }
    };

    attendance.forEach(att => {
      att.records.forEach(record => {
        worksheet.addRow({
          date: new Date(att.date).toLocaleDateString(),
          standard: att.standard?.name || '',
          division: att.division?.name || '',
          teacher: att.teacher?.fullName || '',
          rollNumber: record.rollNumber,
          studentName: record.studentName,
          status: record.status.charAt(0).toUpperCase() + record.status.slice(1)
        });
      });
    });

    // Color code status cells
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        const statusCell = row.getCell(7);
        if (statusCell.value === 'Present') {
          statusCell.font = { color: { argb: '16A34A' } };
        } else if (statusCell.value === 'Absent') {
          statusCell.font = { color: { argb: 'DC2626' } };
        } else if (statusCell.value === 'Leave') {
          statusCell.font = { color: { argb: 'F59E0B' } };
        }
      }
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=attendance-report.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
};

// @desc    Export report to PDF (sends JSON data for client-side PDF generation)
// @route   GET /api/reports/export/pdf
// @access  Admin
exports.exportPdf = async (req, res, next) => {
  try {
    const { startDate, endDate, standard, division, teacher } = req.query;
    let query = {};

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

    if (standard) query.standard = standard;
    if (division) query.division = division;
    if (teacher) query.teacher = teacher;

    const attendance = await Attendance.find(query)
      .populate('standard division teacher', 'name fullName')
      .sort({ date: -1 });

    // Return data for client-side PDF generation
    const reportData = attendance.map(att => {
      const tot = (att.totalPresent || 0) + (att.totalAbsent || 0) + (att.totalLeave || 0);
      const pct = tot > 0 ? Math.round((att.totalPresent / tot) * 100) : 0;
      return {
        date: new Date(att.date).toLocaleDateString(),
        standard: att.standard?.name || '',
        division: att.division?.name || '',
        teacher: att.teacher?.fullName || '',
        totalPresent: att.totalPresent,
        totalAbsent: att.totalAbsent,
        totalLeave: att.totalLeave,
        percentage: pct,
        records: att.records.map(r => ({
          rollNumber: r.rollNumber,
          studentName: r.studentName,
          status: r.status
        }))
      };
    });

    res.json({ success: true, data: reportData });
  } catch (error) {
    next(error);
  }
};
