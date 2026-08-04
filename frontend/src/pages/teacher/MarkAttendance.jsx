import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  HiOutlineCheckCircle, HiOutlineXCircle, HiOutlineClock,
  HiOutlineMagnifyingGlass, HiOutlineCheckBadge, HiOutlineExclamationTriangle,
  HiOutlineClipboardDocumentCheck, HiOutlineAcademicCap,
  HiOutlinePencilSquare, HiOutlineListBullet
} from 'react-icons/hi2';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import toast from 'react-hot-toast';

const MarkAttendance = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [assignedClasses, setAssignedClasses] = useState([]);
  const [selectedStandard, setSelectedStandard] = useState(searchParams.get('standard') || '');
  const [selectedDivision, setSelectedDivision] = useState(searchParams.get('division') || '');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [existingAttendance, setExistingAttendance] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [entryMode, setEntryMode] = useState('summary'); // 'summary' | 'detailed'

  // Summary counts for inputs
  const [presentBoysInput, setPresentBoysInput] = useState(0);
  const [presentGirlsInput, setPresentGirlsInput] = useState(0);

  // Custom roll strength state
  const [isEditingStrength, setIsEditingStrength] = useState(false);
  const [customBoysCount, setCustomBoysCount] = useState(0);
  const [customGirlsCount, setCustomGirlsCount] = useState(0);

  useEffect(() => {
    fetchAssignedClasses();
  }, []);

  useEffect(() => {
    if (selectedStandard && selectedDivision && selectedDate) {
      checkAndLoadAttendance();
    }
  }, [selectedStandard, selectedDivision, selectedDate]);

  const fetchAssignedClasses = async () => {
    try {
      const res = await api.get('/dashboard/teacher');
      setAssignedClasses(res.data.data.assignedClasses || []);
    } catch (error) {
      console.error('Failed to load assigned classes');
    }
  };

  const checkAndLoadAttendance = async () => {
    setLoading(true);
    try {
      // Check if attendance exists
      const checkRes = await api.get('/attendance/check', {
        params: { date: selectedDate, standard: selectedStandard, division: selectedDivision }
      });

      // Load students
      const studentsRes = await api.get('/students/by-class', {
        params: { standard: selectedStandard, division: selectedDivision }
      });

      const studentList = studentsRes.data.data;
      setStudents(studentList);

      let initialRecords = [];
      if (checkRes.data.exists) {
        setExistingAttendance(checkRes.data.data);
        const existingRecords = checkRes.data.data.records;
        initialRecords = studentList.map(s => {
          const existing = existingRecords.find(r => r.student === s._id || r.student?._id === s._id);
          return {
            student: s._id,
            rollNumber: s.rollNumber,
            studentName: s.name,
            gender: s.gender || 'male',
            status: existing?.status || 'present'
          };
        });
      } else {
        setExistingAttendance(null);
        initialRecords = studentList.map(s => ({
          student: s._id,
          rollNumber: s.rollNumber,
          studentName: s.name,
          gender: s.gender || 'male',
          status: 'present'
        }));
      }

      setRecords(initialRecords);

      // Sync summary input counts
      const boysPresentCount = initialRecords.filter(r => (r.gender === 'male' || !r.gender) && r.status === 'present').length;
      const girlsPresentCount = initialRecords.filter(r => r.gender === 'female' && r.status === 'present').length;
      setPresentBoysInput(boysPresentCount);
      setPresentGirlsInput(girlsPresentCount);

    } catch (error) {
      toast.error(t('common.error', 'Failed to load attendance data'));
    } finally {
      setLoading(false);
    }
  };

  // When teacher changes present boys input box
  const handlePresentBoysChange = (val) => {
    const boysList = records.filter(r => r.gender === 'male' || !r.gender);
    const num = Math.min(Math.max(0, parseInt(val) || 0), boysList.length);
    setPresentBoysInput(num);

    let boysCounted = 0;
    const updated = records.map(r => {
      if (r.gender === 'male' || !r.gender) {
        boysCounted++;
        return { ...r, status: boysCounted <= num ? 'present' : 'absent' };
      }
      return r;
    });
    setRecords(updated);
  };

  // When teacher changes present girls input box
  const handlePresentGirlsChange = (val) => {
    const girlsList = records.filter(r => r.gender === 'female');
    const num = Math.min(Math.max(0, parseInt(val) || 0), girlsList.length);
    setPresentGirlsInput(num);

    let girlsCounted = 0;
    const updated = records.map(r => {
      if (r.gender === 'female') {
        girlsCounted++;
        return { ...r, status: girlsCounted <= num ? 'present' : 'absent' };
      }
      return r;
    });
    setRecords(updated);
  };

  const updateStatus = (index, status) => {
    const updated = [...records];
    updated[index].status = status;
    setRecords(updated);

    // Sync input values
    const boysPresentCount = updated.filter(r => (r.gender === 'male' || !r.gender) && r.status === 'present').length;
    const girlsPresentCount = updated.filter(r => r.gender === 'female' && r.status === 'present').length;
    setPresentBoysInput(boysPresentCount);
    setPresentGirlsInput(girlsPresentCount);
  };

  const markAllPresent = () => {
    const updated = records.map(r => ({ ...r, status: 'present' }));
    setRecords(updated);
    const boysCount = updated.filter(r => r.gender === 'male' || !r.gender).length;
    const girlsCount = updated.filter(r => r.gender === 'female').length;
    setPresentBoysInput(boysCount);
    setPresentGirlsInput(girlsCount);
  };

  const handleSubmit = async () => {
    if (records.length === 0) {
      toast.error(t('attendance.noStudentsInClass', 'No students to mark attendance for'));
      return;
    }

    setSubmitting(true);
    try {
      if (existingAttendance) {
        await api.put(`/attendance/${existingAttendance._id}`, { records });
        toast.success(t('common.success', 'Attendance updated successfully'));
      } else {
        await api.post('/attendance', {
          date: selectedDate,
          standard: selectedStandard,
          division: selectedDivision,
          records
        });
        toast.success(t('common.success', 'Attendance submitted successfully'));
      }
      checkAndLoadAttendance();
    } catch (error) {
      toast.error(error.response?.data?.message || t('common.error', 'Failed to save attendance'));
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRecords = records.filter(r =>
    r.studentName.toLowerCase().includes(search.toLowerCase()) ||
    r.rollNumber.toLowerCase().includes(search.toLowerCase())
  );

  // Roll Strength (Total Registered)
  const totalBoys = records.filter(r => r.gender === 'male' || !r.gender).length;
  const totalGirls = records.filter(r => r.gender === 'female').length;

  // Present & Absent
  const absentBoys = Math.max(0, totalBoys - presentBoysInput);
  const absentGirls = Math.max(0, totalGirls - presentGirlsInput);
  const totalAbsent = absentBoys + absentGirls;

  const statusBtn = (index, status, icon, labelKey, activeColor, inactiveColor) => (
    <button
      onClick={() => updateStatus(index, status)}
      className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
        records[index]?.status === status ? activeColor : inactiveColor
      }`}
    >
      {icon}
      <span className="hidden sm:inline">{t(labelKey)}</span>
    </button>
  );

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{t('attendance.title', 'Mark Attendance')}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t('attendance.subtitle', 'Select class, date & fill attendance numbers or student list')}</p>
        </div>

        {records.length > 0 && (
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setEntryMode('summary')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                entryMode === 'summary'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <HiOutlinePencilSquare className="w-4 h-4" />
              {t('attendance.quickMode', 'Quick Numbers Entry')}
            </button>
            <button
              onClick={() => setEntryMode('detailed')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                entryMode === 'detailed'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <HiOutlineListBullet className="w-4 h-4" />
              {t('attendance.detailedMode', 'Roll Call List')}
            </button>
          </div>
        )}
      </motion.div>

      {/* Selection Controls */}
      <div className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200/60 dark:border-slate-700/40 p-5 backdrop-blur-xl">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t('attendance.dateLabel', 'Date')}
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t('attendance.classLabel', 'Class & Division')}
            </label>
            <select
              value={`${selectedStandard}-${selectedDivision}`}
              onChange={(e) => {
                const [std, div] = e.target.value.split('-');
                setSelectedStandard(std);
                setSelectedDivision(div);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="-">{t('attendance.selectClass', 'Select Class')}</option>
              {assignedClasses.map((cls, i) => (
                <option key={i} value={`${cls.standard._id}-${cls.division._id}`}>
                  Std {cls.standard.name} - {cls.division.name} ({cls.studentCount} {t('attendance.students', 'students')})
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={markAllPresent}
              disabled={records.length === 0}
              className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40 hover:bg-emerald-100 transition-colors disabled:opacity-50"
            >
              {t('attendance.markAllPresent', '✓ Mark All Present')}
            </button>
          </div>
        </div>
      </div>

      {/* Existing Attendance Alert */}
      {existingAttendance && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40"
        >
          <HiOutlineExclamationTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <p className="text-sm text-amber-700 dark:text-amber-400 font-medium">
            {t('attendance.alreadySubmitted', 'Attendance already submitted for this date. You can update it below.')}
          </p>
        </motion.div>
      )}

      {/* Number Entry Form Layout */}
      {records.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200/60 dark:border-slate-700/40 p-6 backdrop-blur-xl space-y-6"
        >
          {/* Section 1: Roll Strength */}
          <div>
            <div className="flex items-center justify-between border-b border-red-100 dark:border-red-900/30 pb-2 mb-4">
              <h3 className="text-base font-bold text-red-900 dark:text-red-300">
                {t('attendance.rollStrengthHeader', 'Roll Strength')}
              </h3>
              <button
                type="button"
                onClick={() => {
                  if (!isEditingStrength) {
                    setCustomBoysCount(totalBoys);
                    setCustomGirlsCount(totalGirls);
                    setIsEditingStrength(true);
                  } else {
                    setIsEditingStrength(false);
                  }
                }}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 transition-colors"
              >
                {isEditingStrength ? t('attendance.cancelCustomize', 'Cancel') : t('attendance.customizeRollStrength', '⚙️ Customize Roll Strength')}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('attendance.registeredBoys', 'Registered Boys')}
                </label>
                <input
                  type="number"
                  min={0}
                  readOnly={!isEditingStrength}
                  value={isEditingStrength ? customBoysCount : totalBoys}
                  onChange={(e) => setCustomBoysCount(e.target.value)}
                  className={`w-full px-4 py-3 rounded-xl text-base font-bold transition-all ${
                    isEditingStrength
                      ? 'bg-white dark:bg-slate-900 border-2 border-indigo-500 text-indigo-700 dark:text-indigo-300 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 cursor-not-allowed'
                  }`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('attendance.registeredGirls', 'Registered Girls')}
                </label>
                <input
                  type="number"
                  min={0}
                  readOnly={!isEditingStrength}
                  value={isEditingStrength ? customGirlsCount : totalGirls}
                  onChange={(e) => setCustomGirlsCount(e.target.value)}
                  className={`w-full px-4 py-3 rounded-xl text-base font-bold transition-all ${
                    isEditingStrength
                      ? 'bg-white dark:bg-slate-900 border-2 border-purple-500 text-purple-700 dark:text-purple-300 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 cursor-not-allowed'
                  }`}
                />
              </div>
            </div>

            {isEditingStrength && (
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      setLoading(true);
                      await api.post('/students/update-class-strength', {
                        standard: selectedStandard,
                        division: selectedDivision,
                        boysCount: customBoysCount,
                        girlsCount: customGirlsCount
                      });
                      toast.success(t('common.success', 'Roll strength updated successfully!'));
                      setIsEditingStrength(false);
                      checkAndLoadAttendance();
                    } catch (err) {
                      toast.error(t('common.error', 'Failed to update roll strength'));
                    } finally {
                      setLoading(false);
                    }
                  }}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md transition-all"
                >
                  {t('attendance.saveCustomStrength', '✓ Save Custom Strength')}
                </button>
              </div>
            )}
          </div>

          {/* Section 2: Present Students Entry */}
          <div>
            <h3 className="text-base font-bold text-red-900 dark:text-red-300 border-b border-red-100 dark:border-red-900/30 pb-2 mb-4">
              {t('attendance.presentHeader', 'Present Students Today')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-1.5">
                  {t('attendance.presentBoys', 'Present Boys')} — Max {totalBoys}
                </label>
                <input
                  type="number"
                  min={0}
                  max={totalBoys}
                  value={presentBoysInput}
                  onChange={(e) => handlePresentBoysChange(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl text-lg font-bold bg-slate-50 dark:bg-slate-900/50 border-2 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-purple-600 dark:text-purple-400 mb-1.5">
                  {t('attendance.presentGirls', 'Present Girls')} — Max {totalGirls}
                </label>
                <input
                  type="number"
                  min={0}
                  max={totalGirls}
                  value={presentGirlsInput}
                  onChange={(e) => handlePresentGirlsChange(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl text-lg font-bold bg-slate-50 dark:bg-slate-900/50 border-2 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Auto Calculations Cards */}
          <div>
            <h3 className="text-base font-bold text-red-900 dark:text-red-300 border-b border-red-100 dark:border-red-900/30 pb-2 mb-4">
              {t('attendance.autoCalcHeader', 'Auto Calculations')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-amber-50/80 dark:bg-amber-950/30 rounded-2xl p-4 border-2 border-dashed border-amber-300 dark:border-amber-700/60 text-center">
                <p className="text-3xl font-black text-amber-700 dark:text-amber-400">{absentBoys}</p>
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-400 mt-1">{t('attendance.absentBoys', 'Absent Boys')}</p>
              </div>
              <div className="bg-amber-50/80 dark:bg-amber-950/30 rounded-2xl p-4 border-2 border-dashed border-amber-300 dark:border-amber-700/60 text-center">
                <p className="text-3xl font-black text-amber-700 dark:text-amber-400">{absentGirls}</p>
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-400 mt-1">{t('attendance.absentGirls', 'Absent Girls')}</p>
              </div>
              <div className="bg-red-50/80 dark:bg-red-950/30 rounded-2xl p-4 border-2 border-dashed border-red-300 dark:border-red-700/60 text-center">
                <p className="text-3xl font-black text-red-600 dark:text-red-400">{totalAbsent}</p>
                <p className="text-xs font-semibold text-red-700 dark:text-red-400 mt-1">{t('attendance.totalAbsent', 'Total Absent')}</p>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full py-4 rounded-2xl text-base font-bold text-white bg-gradient-to-r from-red-800 via-red-700 to-red-900 hover:from-red-900 hover:to-red-950 shadow-xl shadow-red-900/30 disabled:opacity-60 transition-all flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {t('attendance.saving', 'Saving...')}
                </>
              ) : (
                <>
                  <HiOutlineCheckBadge className="w-6 h-6" />
                  {t('attendance.saveData', 'Save Attendance Data')}
                </>
              )}
            </button>
          </div>
        </motion.div>
      )}

      {/* Detailed Roll-Call Student Table */}
      {entryMode === 'detailed' && records.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          {/* Student Search */}
          <div className="relative">
            <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('attendance.searchStudent', 'Search student...')}
              className="w-full sm:w-80 pl-9 pr-4 py-2.5 rounded-xl text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <div className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200/60 dark:border-slate-700/40 overflow-hidden backdrop-blur-xl">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-slate-50/50 dark:bg-slate-900/30">
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 w-12">#</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">{t('attendance.rollNo', 'Roll No')}</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">{t('attendance.studentName', 'Student Name')}</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">{t('attendance.gender', 'Gender')}</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">{t('attendance.status', 'Status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/40">
                  {filteredRecords.map((record, i) => {
                    const originalIndex = records.findIndex(r => r.student === record.student);
                    const isGirl = record.gender === 'female';
                    return (
                      <motion.tr
                        key={record.student}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.02 }}
                        className="hover:bg-slate-50/50 dark:hover:bg-slate-700/20"
                      >
                        <td className="px-4 py-3 text-sm text-slate-500">{i + 1}</td>
                        <td className="px-4 py-3 text-sm font-mono font-semibold text-indigo-600 dark:text-indigo-400">{record.rollNumber}</td>
                        <td className="px-4 py-3 text-sm font-medium text-slate-900 dark:text-white">{record.studentName}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            isGirl
                              ? 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400'
                              : 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400'
                          }`}>
                            {isGirl ? `👧 ${t('students.girl', 'Girl')}` : `👦 ${t('students.boy', 'Boy')}`}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1">
                            {statusBtn(originalIndex, 'present',
                              <HiOutlineCheckCircle className="w-4 h-4" />, 'attendance.presentBtn',
                              'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 shadow-sm',
                              'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                            )}
                            {statusBtn(originalIndex, 'absent',
                              <HiOutlineXCircle className="w-4 h-4" />, 'attendance.absentBtn',
                              'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 shadow-sm',
                              'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                            )}
                            {statusBtn(originalIndex, 'leave',
                              <HiOutlineClock className="w-4 h-4" />, 'attendance.leaveBtn',
                              'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 shadow-sm',
                              'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
        </div>
      )}

      {!loading && records.length === 0 && selectedStandard && selectedDivision && (
        <div className="text-center py-16 px-4 bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200/60 dark:border-slate-700/40">
          <HiOutlineAcademicCap className="w-12 h-12 mx-auto mb-3 text-slate-400 opacity-50" />
          <h3 className="text-base font-semibold text-slate-800 dark:text-white">{t('attendance.noStudentsInClass', 'No students found in this class')}</h3>
          <button
            onClick={async () => {
              try {
                const sampleBoys = ['Aarav Sharma', 'Vivaan Patel', 'Aditya Verma', 'Vihaan Singh', 'Arjun Kumar', 'Sai Deshmukh', 'Reyansh Gupta', 'Muhammad Ali', 'Ishaan Joshi', 'Shaurya Kulkarni'];
                const sampleGirls = ['Ananya Sen', 'Aadhya Patil', 'Diya Nair', 'Pari Mehta', 'Anvi Rao', 'Myra Agarwal', 'Riya Shinde', 'Isha More', 'Aarohi Gawande', 'Kavya Pawar'];
                
                let roll = 1;
                for (const name of sampleBoys) {
                  await api.post('/students', { rollNumber: roll.toString().padStart(2, '0'), name, gender: 'male', standard: selectedStandard, division: selectedDivision });
                  roll++;
                }
                for (const name of sampleGirls) {
                  await api.post('/students', { rollNumber: roll.toString().padStart(2, '0'), name, gender: 'female', standard: selectedStandard, division: selectedDivision });
                  roll++;
                }
                toast.success(t('common.success', 'Sample students added!'));
                checkAndLoadAttendance();
              } catch (err) {
                toast.error(t('common.error', 'Failed to add sample students'));
              }
            }}
            className="mt-4 px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 shadow-lg shadow-indigo-500/25 transition-all"
          >
            {t('attendance.addSampleStudents', '+ Add Sample Students to Class (10 Boys + 10 Girls)')}
          </button>
        </div>
      )}

      {!loading && !selectedStandard && (
        <div className="text-center py-16 text-slate-400">
          <HiOutlineClipboardDocumentCheck className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>{t('attendance.selectClassToBegin', 'Select a class and date to begin filling attendance')}</p>
        </div>
      )}
    </div>
  );
};

export default MarkAttendance;
