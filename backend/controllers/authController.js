const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const Teacher = require('../models/Teacher');

// Generate JWT Token
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE
  });
};

// @desc    Login admin or teacher
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanPassword = String(password).trim();

    // Check in admins first
    let user = await Admin.findOne({ email: cleanEmail }).select('+password');
    let role = 'admin';

    // If not admin, check teachers
    if (!user) {
      user = await Teacher.findOne({ email: cleanEmail }).select('+password');
      role = 'teacher';
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Check if teacher is active
    if (role === 'teacher' && user.status === 'inactive') {
      return res.status(401).json({
        success: false,
        message: 'Your account has been deactivated. Please contact admin.'
      });
    }

    // Check password
    const isMatch = await user.matchPassword(cleanPassword);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const token = generateToken(user._id, role);

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        name: role === 'admin' ? user.name : user.fullName,
        email: user.email,
        role
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    let user;
    if (req.user.role === 'admin') {
      user = await Admin.findById(req.user._id);
    } else {
      user = await Teacher.findById(req.user._id)
        .populate('assignedClasses.standard assignedClasses.division');
    }

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        name: req.user.role === 'admin' ? user.name : user.fullName,
        email: user.email,
        role: req.user.role,
        ...(req.user.role === 'teacher' && { assignedClasses: user.assignedClasses, mobile: user.mobile })
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Change password
// @route   PUT /api/auth/change-password
// @access  Private
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Please provide current and new password' });
    }

    let user;
    if (req.user.role === 'admin') {
      user = await Admin.findById(req.user._id).select('+password');
    } else {
      user = await Teacher.findById(req.user._id).select('+password');
    }

    const isMatch = await user.matchPassword(String(currentPassword).trim());
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    user.password = String(newPassword).trim();
    await user.save();

    res.json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    next(error);
  }
};
