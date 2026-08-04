const express = require('express');
const router = express.Router();
const {
  getStudents, getStudent, getStudentsByClass,
  createStudent, updateStudent, deleteStudent,
  importStudents, exportStudents, updateClassStrength, uploadMiddleware
} = require('../controllers/studentController');
const { protect, authorize } = require('../middlewares/auth');

router.use(protect);

router.get('/by-class', getStudentsByClass);
router.post('/update-class-strength', updateClassStrength);
router.get('/export', authorize('admin'), exportStudents);
router.post('/import', authorize('admin'), uploadMiddleware, importStudents);

router.route('/')
  .get(getStudents)
  .post(authorize('admin'), createStudent);

router.route('/:id')
  .get(getStudent)
  .put(authorize('admin'), updateStudent)
  .delete(authorize('admin'), deleteStudent);

module.exports = router;
