const Student = require('../models/Student');
const ExcelJS = require('exceljs');
const multer = require('multer');

// Configure multer for file upload
const storage = multer.memoryStorage();
const upload = multer({ storage });

// @desc    Get all students
// @route   GET /api/students
// @access  Admin / Teacher
exports.getStudents = async (req, res, next) => {
  try {
    const { search, standard, division, status, page = 1, limit = 50 } = req.query;
    let query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { rollNumber: { $regex: search, $options: 'i' } }
      ];
    }

    if (standard) query.standard = standard;
    if (division) query.division = division;
    if (status) query.status = status;

    const total = await Student.countDocuments(query);
    const students = await Student.find(query)
      .populate('standard division')
      .sort({ rollNumber: 1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      success: true,
      count: students.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      data: students
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get students by class (standard + division)
// @route   GET /api/students/by-class
// @access  Teacher
exports.getStudentsByClass = async (req, res, next) => {
  try {
    const { standard, division } = req.query;

    if (!standard || !division) {
      return res.status(400).json({
        success: false,
        message: 'Standard and Division are required'
      });
    }

    const students = await Student.find({
      standard,
      division,
      status: 'active'
    })
      .populate('standard division')
      .sort({ rollNumber: 1 });

    res.json({ success: true, count: students.length, data: students });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single student
// @route   GET /api/students/:id
// @access  Admin
exports.getStudent = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id).populate('standard division');

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    res.json({ success: true, data: student });
  } catch (error) {
    next(error);
  }
};

// @desc    Create student
// @route   POST /api/students
// @access  Admin
exports.createStudent = async (req, res, next) => {
  try {
    const student = await Student.create(req.body);
    const populated = await Student.findById(student._id).populate('standard division');

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @desc    Update student
// @route   PUT /api/students/:id
// @access  Admin
exports.updateStudent = async (req, res, next) => {
  try {
    const student = await Student.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    }).populate('standard division');

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    res.json({ success: true, data: student });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete student
// @route   DELETE /api/students/:id
// @access  Admin
exports.deleteStudent = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    await Student.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: 'Student deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Import students from Excel
// @route   POST /api/students/import
// @access  Admin
exports.importStudents = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please upload an Excel file'
      });
    }

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(req.file.buffer);
    const worksheet = workbook.worksheets[0];

    const students = [];
    const errors = [];

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // Skip header row

      const rollNumber = row.getCell(1).value?.toString()?.trim();
      const name = row.getCell(2).value?.toString()?.trim();
      const genderRaw = row.getCell(3).value?.toString()?.trim()?.toLowerCase();
      const gender = (genderRaw === 'female' || genderRaw === 'girl' || genderRaw === 'f') ? 'female' : 'male';
      const standard = row.getCell(4).value?.toString()?.trim();
      const division = row.getCell(5).value?.toString()?.trim();

      if (rollNumber && name && standard && division) {
        students.push({ rollNumber, name, gender, standard, division });
      } else {
        errors.push(`Row ${rowNumber}: Missing required fields`);
      }
    });

    if (students.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid student data found in the file',
        errors
      });
    }

    const result = await Student.insertMany(students, { ordered: false }).catch(err => {
      if (err.insertedDocs) return err.insertedDocs;
      throw err;
    });

    res.json({
      success: true,
      message: `Successfully imported ${Array.isArray(result) ? result.length : 0} students`,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Export students to Excel
// @route   GET /api/students/export
// @access  Admin
exports.exportStudents = async (req, res, next) => {
  try {
    const { standard, division } = req.query;
    let query = {};
    if (standard) query.standard = standard;
    if (division) query.division = division;

    const students = await Student.find(query)
      .populate('standard division')
      .sort({ rollNumber: 1 });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Students');

    worksheet.columns = [
      { header: 'Roll Number', key: 'rollNumber', width: 15 },
      { header: 'Student Name', key: 'name', width: 30 },
      { header: 'Gender', key: 'gender', width: 12 },
      { header: 'Standard', key: 'standard', width: 15 },
      { header: 'Division', key: 'division', width: 15 },
      { header: 'Status', key: 'status', width: 15 }
    ];

    // Style header row
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: '4F46E5' }
    };
    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };

    students.forEach(student => {
      worksheet.addRow({
        rollNumber: student.rollNumber,
        name: student.name,
        gender: student.gender ? student.gender.charAt(0).toUpperCase() + student.gender.slice(1) : 'Male',
        standard: student.standard?.name || '',
        division: student.division?.name || '',
        status: student.status
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=students.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
};

// @desc    Update/Customize class total student strength (boys and girls count)
// @route   POST /api/students/update-class-strength
// @access  Protected
exports.updateClassStrength = async (req, res, next) => {
  try {
    const { standard, division, boysCount, girlsCount } = req.body;

    if (!standard || !division) {
      return res.status(400).json({ success: false, message: 'Standard and Division are required' });
    }

    const targetBoys = parseInt(boysCount) || 0;
    const targetGirls = parseInt(girlsCount) || 0;

    const existingStudents = await Student.find({ standard, division });
    const existingBoys = existingStudents.filter(s => s.gender === 'male' || !s.gender);
    const existingGirls = existingStudents.filter(s => s.gender === 'female');

    let currentRollMax = 0;
    existingStudents.forEach(s => {
      const rNum = parseInt(s.rollNumber);
      if (!isNaN(rNum) && rNum > currentRollMax) {
        currentRollMax = rNum;
      }
    });

    const sampleBoysNames = [
      'Aarav Sharma', 'Vivaan Patel', 'Aditya Verma', 'Vihaan Singh', 'Arjun Kumar',
      'Sai Deshmukh', 'Reyansh Gupta', 'Muhammad Ali', 'Ishaan Joshi', 'Shaurya Kulkarni',
      'Kabir Mehta', 'Rudra Joshi', 'Anay Pandey', 'Dhruv Shah', 'Devansh Malhotra'
    ];

    const sampleGirlsNames = [
      'Ananya Sen', 'Aadhya Patil', 'Diya Nair', 'Pari Mehta', 'Anvi Rao',
      'Myra Agarwal', 'Riya Shinde', 'Isha More', 'Aarohi Gawande', 'Kavya Pawar',
      'Saanvi Deshmukh', 'Avani Kulkarni', 'Neha Gupta', 'Pooja Bhatia', 'Tanvi Mahajan'
    ];

    // Add missing boys if targetBoys > existingBoys.length
    if (targetBoys > existingBoys.length) {
      const neededBoys = targetBoys - existingBoys.length;
      for (let i = 0; i < neededBoys; i++) {
        currentRollMax++;
        const nameIndex = (existingBoys.length + i) % sampleBoysNames.length;
        await Student.create({
          rollNumber: currentRollMax.toString().padStart(2, '0'),
          name: sampleBoysNames[nameIndex],
          gender: 'male',
          standard,
          division,
          status: 'active'
        });
      }
    }

    // Add missing girls if targetGirls > existingGirls.length
    if (targetGirls > existingGirls.length) {
      const neededGirls = targetGirls - existingGirls.length;
      for (let i = 0; i < neededGirls; i++) {
        currentRollMax++;
        const nameIndex = (existingGirls.length + i) % sampleGirlsNames.length;
        await Student.create({
          rollNumber: currentRollMax.toString().padStart(2, '0'),
          name: sampleGirlsNames[nameIndex],
          gender: 'female',
          standard,
          division,
          status: 'active'
        });
      }
    }

    const updatedList = await Student.find({ standard, division }).sort({ rollNumber: 1 });
    res.json({ success: true, count: updatedList.length, data: updatedList });
  } catch (error) {
    next(error);
  }
};

// Export multer upload middleware
exports.uploadMiddleware = upload.single('file');

