const CategoryStrength = require('../models/CategoryStrength');
const Teacher = require('../models/Teacher');

// Helper to sanitize & sum category inputs
const calculateTotals = (categories) => {
  const mainCats = ['sc', 'st', 'ntvj', 'sbc', 'obc', 'open'];
  const allCats = ['sc', 'st', 'ntvj', 'sbc', 'obc', 'open', 'minority'];
  const formatted = {};
  let totalBoys = 0;
  let totalGirls = 0;

  allCats.forEach(c => {
    const b = Math.max(0, parseInt(categories?.[c]?.boys || 0, 10));
    const g = Math.max(0, parseInt(categories?.[c]?.girls || 0, 10));
    formatted[c] = { boys: b, girls: g, total: b + g };
    if (mainCats.includes(c)) {
      totalBoys += b;
      totalGirls += g;
    }
  });

  return { formatted, totalBoys, totalGirls, grandTotal: totalBoys + totalGirls };
};

// @desc    Get category strength for logged in teacher's class
// @route   GET /api/category-strength/my-class
// @access  Teacher
// @desc    Get category strength for logged in teacher's class
// @route   GET /api/category-strength/my-class
// @access  Teacher
exports.getMyCategoryStrength = async (req, res, next) => {
  try {
    const teacher = await Teacher.findById(req.user._id)
      .populate('assignedClasses.standard assignedClasses.division');

    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher not found' });
    }

    const assigned = teacher.assignedClasses && teacher.assignedClasses[0];

    if (!assigned || !assigned.standard || !assigned.division) {
      return res.status(400).json({
        success: false,
        message: 'No assigned class found for this teacher'
      });
    }

    const targetMonth = req.query.month || 'July 2026';

    let record = await CategoryStrength.findOne({
      standard: assigned.standard._id,
      division: assigned.division._id,
      month: targetMonth
    }).populate('standard division teacher', 'name fullName');

    if (!record) {
      // Check if any record exists for this class
      record = await CategoryStrength.findOne({
        standard: assigned.standard._id,
        division: assigned.division._id
      }).populate('standard division teacher', 'name fullName');
    }

    if (!record) {
      // Create empty record if not exists
      record = await CategoryStrength.create({
        teacher: teacher._id,
        standard: assigned.standard._id,
        division: assigned.division._id,
        month: targetMonth
      });
      record = await record.populate('standard division teacher', 'name fullName');
    }

    res.json({
      success: true,
      data: record,
      classInfo: {
        standardName: assigned.standard.name,
        divisionName: assigned.division.name,
        teacherName: teacher.fullName
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update category strength for logged in teacher's class
// @route   POST /api/category-strength/my-class
// @access  Teacher
exports.updateMyCategoryStrength = async (req, res, next) => {
  try {
    const teacher = await Teacher.findById(req.user._id);
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher not found' });
    }

    const assigned = teacher.assignedClasses && teacher.assignedClasses[0];
    if (!assigned || !assigned.standard || !assigned.division) {
      return res.status(400).json({ success: false, message: 'No assigned class found for this teacher' });
    }

    const { categories, month } = req.body;
    const targetMonth = month || 'July 2026';
    const { formatted, totalBoys, totalGirls, grandTotal } = calculateTotals(categories);

    let record = await CategoryStrength.findOne({
      standard: assigned.standard._id,
      division: assigned.division._id,
      month: targetMonth
    });

    if (!record) {
      record = await CategoryStrength.findOne({
        standard: assigned.standard._id,
        division: assigned.division._id
      });
    }

    if (record) {
      record.teacher = teacher._id;
      record.month = targetMonth;
      record.categories = formatted;
      record.totalBoys = totalBoys;
      record.totalGirls = totalGirls;
      record.grandTotal = grandTotal;
      await record.save();
    } else {
      record = await CategoryStrength.create({
        teacher: teacher._id,
        standard: assigned.standard._id,
        division: assigned.division._id,
        month: targetMonth,
        categories: formatted,
        totalBoys,
        totalGirls,
        grandTotal
      });
    }

    // Sync totalBoys & totalGirls on Teacher's assignedClasses
    if (teacher.assignedClasses && teacher.assignedClasses[0]) {
      teacher.assignedClasses[0].totalBoys = totalBoys;
      teacher.assignedClasses[0].totalGirls = totalGirls;
      teacher.assignedClasses[0].totalStudents = grandTotal;
      await teacher.save();
    }

    const populated = await CategoryStrength.findById(record._id)
      .populate('standard division teacher', 'name fullName');

    res.json({
      success: true,
      message: 'Category student strength updated successfully',
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get category strength for all classes (Admin Summary)
// @route   GET /api/category-strength/all
// @access  Admin
exports.getAllCategoryStrength = async (req, res, next) => {
  try {
    const selectedDate = req.query.date || new Date().toISOString().slice(0, 10);
    const selectedMonth = req.query.month || 'July 2026';

    const teachers = await Teacher.find()
      .populate('assignedClasses.standard assignedClasses.division')
      .lean();

    const allRecords = await CategoryStrength.find()
      .populate('standard division teacher', 'name fullName')
      .lean();

    const recordMap = {};
    allRecords.forEach(rec => {
      const key = `${rec.standard?._id}_${rec.division?._id}`;
      const recDate = rec.dateStr || (rec.createdAt ? new Date(rec.createdAt).toISOString().slice(0, 10) : '2026-08-07');

      // STRICT DATE RULE: Only match records created/updated ON OR BEFORE selectedDate!
      // Exclude future records (e.g., if searching for yesterday 2026-08-07, exclude records added today 2026-08-08)
      if (recDate <= selectedDate) {
        if (!recordMap[key]) {
          recordMap[key] = rec;
        } else {
          // If multiple past records exist, pick the most recent one up to selectedDate
          const existingDate = recordMap[key].dateStr || (recordMap[key].createdAt ? new Date(recordMap[key].createdAt).toISOString().slice(0, 10) : '');
          if (recDate >= existingDate) {
            recordMap[key] = rec;
          }
        }
      }
    });

    // Format list of all assigned classes
    const list = teachers.flatMap(t => {
      return (t.assignedClasses || []).map(ac => {
        if (!ac.standard || !ac.division) return null;
        const key = `${ac.standard._id}_${ac.division._id}`;
        const rec = recordMap[key];

        const stdNum = parseInt(String(ac.standard.name).match(/\d+/)?.[0] || '999', 10);
        const divStr = String(ac.division.name).trim();

        return {
          teacherId: t._id,
          teacherName: t.fullName,
          standardId: ac.standard._id,
          standardName: ac.standard.name,
          divisionId: ac.division._id,
          divisionName: ac.division.name,
          stdNum,
          divStr,
          recordId: rec ? rec._id : null,
          categories: rec ? rec.categories : {
            sc: { boys: 0, girls: 0, total: 0 },
            st: { boys: 0, girls: 0, total: 0 },
            ntvj: { boys: 0, girls: 0, total: 0 },
            sbc: { boys: 0, girls: 0, total: 0 },
            obc: { boys: 0, girls: 0, total: 0 },
            open: { boys: 0, girls: 0, total: 0 },
            minority: { boys: 0, girls: 0, total: 0 }
          },
          totalBoys: rec ? rec.totalBoys : 0,
          totalGirls: rec ? rec.totalGirls : 0,
          grandTotal: rec ? rec.grandTotal : 0
        };
      }).filter(Boolean);
    });

    // Sort class-wise ascending (5-A, 5-B ... 12-Science)
    list.sort((a, b) => {
      if (a.stdNum !== b.stdNum) return a.stdNum - b.stdNum;
      return a.divStr.localeCompare(b.divStr, undefined, { numeric: true, sensitivity: 'base' });
    });

    // Calculate grand totals across all classes
    const grandSummary = {
      sc: { boys: 0, girls: 0, total: 0 },
      st: { boys: 0, girls: 0, total: 0 },
      ntvj: { boys: 0, girls: 0, total: 0 },
      sbc: { boys: 0, girls: 0, total: 0 },
      obc: { boys: 0, girls: 0, total: 0 },
      open: { boys: 0, girls: 0, total: 0 },
      minority: { boys: 0, girls: 0, total: 0 },
      totalBoys: 0,
      totalGirls: 0,
      grandTotal: 0
    };

    const cats = ['sc', 'st', 'ntvj', 'sbc', 'obc', 'open', 'minority'];
    list.forEach(item => {
      cats.forEach(c => {
        const b = item.categories[c]?.boys || 0;
        const g = item.categories[c]?.girls || 0;
        grandSummary[c].boys += b;
        grandSummary[c].girls += g;
        grandSummary[c].total += (b + g);
      });
      grandSummary.totalBoys += item.totalBoys;
      grandSummary.totalGirls += item.totalGirls;
      grandSummary.grandTotal += item.grandTotal;
    });

    res.json({
      success: true,
      data: list,
      grandSummary
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin update category strength for a specific teacher/class
// @route   POST /api/category-strength/admin-update
// @access  Admin
exports.updateAdminCategoryStrength = async (req, res, next) => {
  try {
    const { teacherId, standardId, divisionId, categories, dateStr } = req.body;

    if (!teacherId || !standardId || !divisionId) {
      return res.status(400).json({ success: false, message: 'Teacher, Standard, and Division IDs required' });
    }

    const targetDate = dateStr || new Date().toISOString().slice(0, 10);
    const { formatted, totalBoys, totalGirls, grandTotal } = calculateTotals(categories);

    let record = await CategoryStrength.findOne({
      standard: standardId,
      division: divisionId,
      dateStr: targetDate
    });

    if (!record) {
      record = await CategoryStrength.findOne({
        standard: standardId,
        division: divisionId
      });
    }

    if (record) {
      record.teacher = teacherId;
      record.dateStr = targetDate;
      record.categories = formatted;
      record.totalBoys = totalBoys;
      record.totalGirls = totalGirls;
      record.grandTotal = grandTotal;
      await record.save();
    } else {
      record = await CategoryStrength.create({
        teacher: teacherId,
        standard: standardId,
        division: divisionId,
        dateStr: targetDate,
        categories: formatted,
        totalBoys,
        totalGirls,
        grandTotal
      });
    }

    // Sync teacher's assigned class totals
    const teacher = await Teacher.findById(teacherId);
    if (teacher && teacher.assignedClasses) {
      const matchIndex = teacher.assignedClasses.findIndex(ac =>
        String(ac.standard) === String(standardId) && String(ac.division) === String(divisionId)
      );
      if (matchIndex !== -1) {
        teacher.assignedClasses[matchIndex].totalBoys = totalBoys;
        teacher.assignedClasses[matchIndex].totalGirls = totalGirls;
        teacher.assignedClasses[matchIndex].totalStudents = grandTotal;
        await teacher.save();
      }
    }

    res.json({
      success: true,
      message: 'Category strength updated successfully',
      data: record
    });
  } catch (error) {
    next(error);
  }
};
