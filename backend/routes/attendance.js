const express = require('express');
const router = express.Router();
const {
  submitAttendance, updateAttendance, checkAttendance,
  getAttendanceHistory, getAttendance, deleteAttendance
} = require('../controllers/attendanceController');
const { protect, authorize } = require('../middlewares/auth');

router.use(protect);

router.get('/check', checkAttendance);
router.get('/history', getAttendanceHistory);

router.route('/')
  .post(submitAttendance);

router.route('/:id')
  .get(getAttendance)
  .put(updateAttendance)
  .delete(authorize('admin'), deleteAttendance);

module.exports = router;
