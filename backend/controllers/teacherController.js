const Teacher = require('../models/Teacher');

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

// Helper to normalize assigned classes data
const normalizeAssignedClasses = (assignedClasses) => {
  if (!assignedClasses || !Array.isArray(assignedClasses)) return [];
  return assignedClasses
    .filter(cls => cls && (cls.standard?._id || cls.standard) && (cls.division?._id || cls.division))
    .map(cls => ({
      standard: cls.standard?._id || cls.standard,
      division: cls.division?._id || cls.division,
      boysCount: parseInt(cls.boysCount) || 0,
      girlsCount: parseInt(cls.girlsCount) || 0
    }));
};

// @desc    Create teacher
// @route   POST /api/teachers
// @access  Admin
exports.createTeacher = async (req, res, next) => {
  try {
    const teacherData = { ...req.body };
    if (teacherData.email) teacherData.email = teacherData.email.trim().toLowerCase();
    if (teacherData.fullName) teacherData.fullName = teacherData.fullName.trim();
    if (teacherData.password) teacherData.password = teacherData.password.trim();
    if (teacherData.assignedClasses) {
      teacherData.assignedClasses = normalizeAssignedClasses(teacherData.assignedClasses);
    }
    if (!teacherData.email && teacherData.mobile) {
      teacherData.email = `${teacherData.mobile.trim()}@school.com`;
    }

    const teacher = await Teacher.create(teacherData);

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

    const updateData = { ...req.body };
    if (updateData.assignedClasses) {
      updateData.assignedClasses = normalizeAssignedClasses(updateData.assignedClasses);
    }

    if (updateData.fullName) teacher.fullName = updateData.fullName.trim();
    if (updateData.email) teacher.email = updateData.email.trim().toLowerCase();
    if (updateData.mobile) teacher.mobile = updateData.mobile.trim();
    if (updateData.status) teacher.status = updateData.status;
    if (updateData.assignedClasses) teacher.assignedClasses = updateData.assignedClasses;

    // Only update password if non-empty string provided
    if (updateData.password && updateData.password.trim().length >= 6) {
      teacher.password = updateData.password.trim();
    }

    await teacher.save();

    const populated = await Teacher.findById(teacher._id)
      .populate('assignedClasses.standard assignedClasses.division');

    res.json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle teacher status (active / inactive)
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
