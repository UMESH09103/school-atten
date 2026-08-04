const Teacher = require('../models/Teacher');
const Student = require('../models/Student');

// Helper to ensure requested number of boys and girls exist for an assigned class
const ensureClassStudents = async (standardId, divisionId, boysCount = 0, girlsCount = 0) => {
  if (!standardId || !divisionId) return;

  const targetBoys = parseInt(boysCount) || 0;
  const targetGirls = parseInt(girlsCount) || 0;

  if (targetBoys <= 0 && targetGirls <= 0) return;

  const existingStudents = await Student.find({ standard: standardId, division: divisionId });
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

  // Add missing boys if targetBoys is higher than existing
  const neededBoys = targetBoys - existingBoys.length;
  for (let i = 0; i < neededBoys; i++) {
    currentRollMax++;
    const nameIndex = (existingBoys.length + i) % sampleBoysNames.length;
    const name = sampleBoysNames[nameIndex];
    await Student.create({
      rollNumber: currentRollMax.toString().padStart(2, '0'),
      name,
      gender: 'male',
      standard: standardId,
      division: divisionId,
      status: 'active'
    });
  }

  // Add missing girls if targetGirls is higher than existing
  const neededGirls = targetGirls - existingGirls.length;
  for (let i = 0; i < neededGirls; i++) {
    currentRollMax++;
    const nameIndex = (existingGirls.length + i) % sampleGirlsNames.length;
    const name = sampleGirlsNames[nameIndex];
    await Student.create({
      rollNumber: currentRollMax.toString().padStart(2, '0'),
      name,
      gender: 'female',
      standard: standardId,
      division: divisionId,
      status: 'active'
    });
  }
};

// @desc    Get all teachers
// @route   GET /api/teachers
// @access  Admin
exports.getTeachers = async (req, res, next) => {
  try {
    const { search, status } = req.query;
    let query = {};

    if (search) {
      query.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { mobile: { $regex: search, $options: 'i' } }
      ];
    }

    if (status) {
      query.status = status;
    }

    const teachers = await Teacher.find(query)
      .populate('assignedClasses.standard assignedClasses.division')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: teachers.length,
      data: teachers
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single teacher
// @route   GET /api/teachers/:id
// @access  Admin
exports.getTeacher = async (req, res, next) => {
  try {
    const teacher = await Teacher.findById(req.params.id)
      .populate('assignedClasses.standard assignedClasses.division');

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }

    res.json({ success: true, data: teacher });
  } catch (error) {
    next(error);
  }
};

// @desc    Create teacher
// @route   POST /api/teachers
// @access  Admin
exports.createTeacher = async (req, res, next) => {
  try {
    const teacher = await Teacher.create(req.body);

    // Process assigned classes and ensure students exist
    if (req.body.assignedClasses && Array.isArray(req.body.assignedClasses)) {
      for (const cls of req.body.assignedClasses) {
        if (cls.standard && cls.division) {
          await ensureClassStudents(cls.standard, cls.division, cls.boysCount || 10, cls.girlsCount || 10);
        }
      }
    }

    const populated = await Teacher.findById(teacher._id)
      .populate('assignedClasses.standard assignedClasses.division');

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @desc    Update teacher
// @route   PUT /api/teachers/:id
// @access  Admin
exports.updateTeacher = async (req, res, next) => {
  try {
    let teacher = await Teacher.findById(req.params.id);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }

    // Process assigned classes and ensure students exist
    if (req.body.assignedClasses && Array.isArray(req.body.assignedClasses)) {
      for (const cls of req.body.assignedClasses) {
        if (cls.standard && cls.division) {
          await ensureClassStudents(cls.standard, cls.division, cls.boysCount || 0, cls.girlsCount || 0);
        }
      }
    }

    if (req.body.password) {
      teacher.fullName = req.body.fullName || teacher.fullName;
      teacher.email = req.body.email || teacher.email;
      teacher.mobile = req.body.mobile || teacher.mobile;
      teacher.password = req.body.password;
      teacher.status = req.body.status || teacher.status;
      if (req.body.assignedClasses) {
        teacher.assignedClasses = req.body.assignedClasses;
      }
      await teacher.save();
    } else {
      const updateData = { ...req.body };
      delete updateData.password;
      teacher = await Teacher.findByIdAndUpdate(req.params.id, updateData, {
        new: true,
        runValidators: true
      });
    }

    const populated = await Teacher.findById(teacher._id)
      .populate('assignedClasses.standard assignedClasses.division');

    res.json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete teacher
// @route   DELETE /api/teachers/:id
// @access  Admin
exports.deleteTeacher = async (req, res, next) => {
  try {
    const teacher = await Teacher.findById(req.params.id);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }

    await Teacher.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: 'Teacher deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle teacher status
// @route   PUT /api/teachers/:id/toggle-status
// @access  Admin
exports.toggleStatus = async (req, res, next) => {
  try {
    const teacher = await Teacher.findById(req.params.id);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }

    teacher.status = teacher.status === 'active' ? 'inactive' : 'active';
    await teacher.save();

    const populated = await Teacher.findById(teacher._id)
      .populate('assignedClasses.standard assignedClasses.division');

    res.json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};
