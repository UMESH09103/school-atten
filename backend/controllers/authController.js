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
    const { email, mobile, loginId, password } = req.body;
    const identifier = String(loginId || mobile || email || '').trim();

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide mobile number / email and password'
      });
    }

    const cleanIdentifier = identifier;
    const cleanEmail = identifier.toLowerCase();
    const cleanPassword = String(password).trim();

    // Extract last 10 digits for mobile search (e.g., 7588097136)
    const digitsOnly = identifier.replace(/\D/g, '');
    const mobile10Digits = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : digitsOnly;

    // Check in admins first (by email, mobile, or username)
    let user = await Admin.findOne({
      $or: [
        { email: cleanEmail },
        { mobile: cleanIdentifier },
        { mobile: mobile10Digits },
        { username: cleanIdentifier }
      ]
    }).select('+password');
    let role = 'admin';

    // If not admin, check teachers (by mobile OR email)
    if (!user) {
      user = await Teacher.findOne({
        $or: [
          { mobile: cleanIdentifier },
          { mobile: mobile10Digits },
          { email: cleanEmail }
        ]
      }).select('+password');
      role = 'teacher';
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid mobile number / email or password'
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
        message: 'Invalid mobile number / email or password'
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
        mobile: user.mobile || '7588097136',
        role: req.user.role,
        ...(req.user.role === 'teacher' && { assignedClasses: user.assignedClasses })
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user profile (Name, Mobile, Email, Password)
// @route   PUT /api/auth/profile
// @access  Private
exports.updateProfile = async (req, res, next) => {
  try {
    const { name, email, mobile, password } = req.body;

    let user;
    if (req.user.role === 'admin') {
      user = await Admin.findById(req.user._id);
    } else {
      user = await Teacher.findById(req.user._id);
    }

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name) {
      if (req.user.role === 'admin') user.name = String(name).trim();
      else user.fullName = String(name).trim();
    }
    if (email) user.email = String(email).trim().toLowerCase();
    if (mobile) user.mobile = String(mobile).trim();

    if (password && String(password).trim().length >= 6) {
      user.password = String(password).trim();
    }

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: req.user.role === 'admin' ? user.name : user.fullName,
        email: user.email,
        mobile: user.mobile,
        role: req.user.role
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
