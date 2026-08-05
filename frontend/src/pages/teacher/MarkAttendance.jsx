import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  HiOutlineUserGroup, HiOutlineCheckCircle,
  HiOutlineClock, HiOutlinePencilSquare, HiOutlineAdjustmentsHorizontal
} from 'react-icons/hi2';
import api from '../../services/api';
import toast from 'react-hot-toast';

const MarkAttendance = () => {
  const { t, i18n } = useTranslation();
  const [assignedClasses, setAssignedClasses] = useState([]);
  const [selectedStandard, setSelectedStandard] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  // Class strengths & inputs
  const [totalBoys, setTotalBoys] = useState(0);
  const [totalGirls, setTotalGirls] = useState(0);

  const [presentBoysInput, setPresentBoysInput] = useState(0);
  const [presentGirlsInput, setPresentGirlsInput] = useState(0);

  const [existingAttendance, setExistingAttendance] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Strength edit state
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
      const classes = res.data.data.assignedClasses || [];
      setAssignedClasses(classes);

      if (classes.length > 0 && (!selectedStandard || !selectedDivision)) {
        const first = classes[0];
        const sId = (first.standard?._id || first.standard)?.toString();
        const dId = (first.division?._id || first.division)?.toString();
        if (sId && dId) {
          setSelectedStandard(sId);
          setSelectedDivision(dId);
        }
      }
    } catch (error) {
      console.error('Failed to load assigned classes');
    }
  };

  const checkAndLoadAttendance = async () => {
    if (!selectedStandard || !selectedDivision) return;
    setLoading(true);
    try {
      // Find assigned class info to get pre-configured boys and girls strength using string normalization
      const assignedCls = assignedClasses.find(c => {
        const sId = (c.standard?._id || c.standard)?.toString();
        const dId = (c.division?._id || c.division)?.toString();
        return sId === selectedStandard.toString() && dId === selectedDivision.toString();
      });

      let tBoys = assignedCls?.boysCount !== undefined ? parseInt(assignedCls.boysCount) : 10;
      let tGirls = assignedCls?.girlsCount !== undefined ? parseInt(assignedCls.girlsCount) : 10;

      // Check if attendance exists for this date
      const checkRes = await api.get('/attendance/check', {
        params: { date: selectedDate, standard: selectedStandard, division: selectedDivision }
      });

      if (checkRes.data.exists && checkRes.data.data) {
        const att = checkRes.data.data;
        setExistingAttendance(att);
        tBoys = att.totalBoys !== undefined ? parseInt(att.totalBoys) : tBoys;
        tGirls = att.totalGirls !== undefined ? parseInt(att.totalGirls) : tGirls;
        setPresentBoysInput(att.boysPresent || 0);
        setPresentGirlsInput(att.girlsPresent || 0);
      } else {
        setExistingAttendance(null);
        setPresentBoysInput(tBoys); // Default all present
        setPresentGirlsInput(tGirls); // Default all present
      }

      setTotalBoys(tBoys);
      setTotalGirls(tGirls);
      setCustomBoysCount(tBoys);
      setCustomGirlsCount(tGirls);
    } catch (error) {
      toast.error(t('common.error', 'Failed to load attendance data'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedStandard || !selectedDivision) {
      toast.error(t('attendance.selectClassToBegin', 'Please select a class first'));
      return;
    }

    setSubmitting(true);
    try {
      const pBoys = Math.min(totalBoys, Math.max(0, parseInt(presentBoysInput) || 0));
      const pGirls = Math.min(totalGirls, Math.max(0, parseInt(presentGirlsInput) || 0));
      const aBoys = Math.max(0, totalBoys - pBoys);
      const aGirls = Math.max(0, totalGirls - pGirls);

      const payload = {
        date: selectedDate,
        standard: selectedStandard,
        division: selectedDivision,
        totalBoys,
        totalGirls,
        boysPresent: pBoys,
        boysAbsent: aBoys,
        girlsPresent: pGirls,
        girlsAbsent: aGirls,
        totalPresent: pBoys + pGirls,
        totalAbsent: aBoys + aGirls,
        totalLeave: 0
      };

      if (existingAttendance) {
        await api.put(`/attendance/${existingAttendance._id}`, payload);
        toast.success(t('common.success', 'Attendance updated successfully'));
      } else {
        await api.post('/attendance', payload);
        toast.success(t('common.success', 'Attendance submitted successfully'));
      }

      // Re-fetch assigned classes & attendance so strength updates propagate across dashboards
      await fetchAssignedClasses();
      await checkAndLoadAttendance();
    } catch (error) {
      toast.error(error.response?.data?.message || t('common.error', 'Failed to save attendance'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplyCustomStrength = () => {
    const b = Math.max(0, parseInt(customBoysCount) || 0);
    const g = Math.max(0, parseInt(customGirlsCount) || 0);
    setTotalBoys(b);
    setTotalGirls(g);
    setPresentBoysInput(b);
    setPresentGirlsInput(g);
    setIsEditingStrength(false);
    toast.success(t('common.success', 'Roll strength updated for this session! Save attendance to apply permanently.'));
  };

  // Calculations
  const pBoys = Math.min(totalBoys, Math.max(0, parseInt(presentBoysInput) || 0));
  const pGirls = Math.min(totalGirls, Math.max(0, parseInt(presentGirlsInput) || 0));
  const absentBoys = Math.max(0, totalBoys - pBoys);
  const absentGirls = Math.max(0, totalGirls - pGirls);
  const totalAbsent = absentBoys + absentGirls;
  const isMarathi = i18n.language === 'mr';

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{t('attendance.title', 'Mark Attendance')}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t('attendance.subtitle', 'Select class, date & fill attendance numbers')}</p>
        </div>
      </motion.div>

      {/* Selection Controls */}
      <div className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200/60 dark:border-slate-700/40 p-5 backdrop-blur-xl">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t('attendance.dateLabel', 'Date (तारीख)')}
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
              {t('attendance.classLabel', 'Class & Division (इयत्ता व तुकडी)')}
            </label>
            <select
              value={`${selectedStandard}-${selectedDivision}`}
              onChange={(e) => {
                const [std, div] = e.target.value.split('-');
                setSelectedStandard(std || '');
                setSelectedDivision(div || '');
              }}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="-">{t('attendance.selectClass', 'Select Class')}</option>
              {assignedClasses.map((cls, i) => {
                const sId = (cls.standard?._id || cls.standard)?.toString();
                const dId = (cls.division?._id || cls.division)?.toString();
                return (
                  <option key={i} value={`${sId}-${dId}`}>
                    Std {cls.standard?.name} - {cls.division?.name}
                  </option>
                );
              })}
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={() => {
                setPresentBoysInput(totalBoys);
                setPresentGirlsInput(totalGirls);
              }}
              disabled={!selectedStandard}
              className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40 hover:bg-emerald-100 transition-colors disabled:opacity-50"
            >
              {t('attendance.markAllPresent', '✓ Mark All Present (सर्व हजर)')}
            </button>
          </div>
        </div>
      </div>

      {!selectedStandard ? (
        <div className="text-center py-16 text-slate-400 bg-white dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700">
          <HiOutlineUserGroup className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>{t('attendance.selectClassToBegin', 'Please select a class to mark attendance')}</p>
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Class Roll Strength Banner */}
          <div className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200/60 dark:border-slate-700/40 p-5 backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-slate-700/40 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isMarathi ? 'पटसंख्या (Roll Strength)' : 'Roll Strength'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isMarathi ? 'प्रशासकाने (Admin) नियुक्त केलेली मुले व मुलींची संख्या' : 'Boys & Girls strength assigned by Admin'}
                </p>
              </div>
              <button
                onClick={() => setIsEditingStrength(!isEditingStrength)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 transition-colors"
              >
                <HiOutlineAdjustmentsHorizontal className="w-4 h-4" />
                <span>{isMarathi ? 'पटसंख्या बदला (Customize Strength)' : 'Customize Roll Strength'}</span>
              </button>
            </div>

            {/* Custom Strength Inline Editor */}
            {isEditingStrength && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mb-4 p-4 bg-indigo-50/50 dark:bg-indigo-950/20 rounded-xl border border-indigo-200/60 dark:border-indigo-800/40">
                <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300 mb-3">
                  {isMarathi ? 'इयत्ता पटसंख्या अद्ययावत करा (Update Class Strength)' : 'Update Class Strength'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      👦 {isMarathi ? 'एकूण मुले पट (Registered Boys)' : 'Registered Boys'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={customBoysCount}
                      onChange={(e) => setCustomBoysCount(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      👧 {isMarathi ? 'एकूण मुली पट (Registered Girls)' : 'Registered Girls'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={customGirlsCount}
                      onChange={(e) => setCustomGirlsCount(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    onClick={() => setIsEditingStrength(false)}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleApplyCustomStrength}
                    className="px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg shadow-sm"
                  >
                    Apply Strength
                  </button>
                </div>
              </motion.div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-slate-50 dark:bg-slate-900/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                <p className="text-xs font-semibold text-slate-500">{isMarathi ? 'एकूण नोंदणीकृत मुले (Registered Boys)' : 'Registered Boys'}</p>
                <p className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{totalBoys}</p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-900/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                <p className="text-xs font-semibold text-slate-500">{isMarathi ? 'एकूण नोंदणीकृत मुली (Registered Girls)' : 'Registered Girls'}</p>
                <p className="text-xl font-black text-purple-600 dark:text-purple-400 mt-1">{totalGirls}</p>
              </div>
            </div>
          </div>

          {/* Numeric Attendance Entry Form */}
          <div className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200/60 dark:border-slate-700/40 p-5 backdrop-blur-xl space-y-6">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white border-b border-slate-200/60 dark:border-slate-700/40 pb-2">
                {isMarathi ? 'आजची उपस्थिती संख्या भरा (Present Students Today)' : 'Present Students Today'}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Boys Present Input */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                  👦 {isMarathi ? `हजर मुले (Present Boys — Max ${totalBoys})` : `Present Boys — Max ${totalBoys}`}
                </label>
                <input
                  type="number"
                  min="0"
                  max={totalBoys}
                  value={presentBoysInput}
                  onChange={(e) => setPresentBoysInput(e.target.value)}
                  className="w-full text-2xl font-black px-4 py-3 bg-indigo-50/50 dark:bg-indigo-950/20 border-2 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              {/* Girls Present Input */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider">
                  👧 {isMarathi ? `हजर मुली (Present Girls — Max ${totalGirls})` : `Present Girls — Max ${totalGirls}`}
                </label>
                <input
                  type="number"
                  min="0"
                  max={totalGirls}
                  value={presentGirlsInput}
                  onChange={(e) => setPresentGirlsInput(e.target.value)}
                  className="w-full text-2xl font-black px-4 py-3 bg-purple-50/50 dark:bg-purple-950/20 border-2 border-purple-200 dark:border-purple-800 text-purple-900 dark:text-purple-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                />
              </div>
            </div>

            {/* Auto Calculations Summary Boxes */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {isMarathi ? 'आपोआप गणना (Auto Calculations)' : 'Auto Calculations'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 rounded-2xl p-4 text-center">
                  <p className="text-3xl font-black text-amber-600 dark:text-amber-400">{absentBoys}</p>
                  <p className="text-xs font-bold text-amber-700 dark:text-amber-300 mt-1">
                    {isMarathi ? 'गैरहजर मुले (Absent Boys)' : 'Absent Boys'}
                  </p>
                </div>

                <div className="bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 rounded-2xl p-4 text-center">
                  <p className="text-3xl font-black text-amber-600 dark:text-amber-400">{absentGirls}</p>
                  <p className="text-xs font-bold text-amber-700 dark:text-amber-300 mt-1">
                    {isMarathi ? 'गैरहजर मुली (Absent Girls)' : 'Absent Girls'}
                  </p>
                </div>

                <div className="bg-red-50/60 dark:bg-red-950/20 border border-red-200 dark:border-red-800/40 rounded-2xl p-4 text-center">
                  <p className="text-3xl font-black text-red-600 dark:text-red-400">{totalAbsent}</p>
                  <p className="text-xs font-bold text-red-700 dark:text-red-300 mt-1">
                    {isMarathi ? 'एकूण गैरहजर (Total Absent)' : 'Total Absent'}
                  </p>
                </div>
              </div>
            </div>

            {/* Save Button */}
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full py-4 rounded-2xl font-bold text-white bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 text-base disabled:opacity-50"
            >
              {submitting ? (
                <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <HiOutlineCheckCircle className="w-6 h-6" />
                  <span>
                    {existingAttendance
                      ? (isMarathi ? 'उपस्थिती माहिती अद्ययावत करा (Update Attendance Data)' : 'Update Attendance Data')
                      : (isMarathi ? 'उपस्थिती माहिती जतन करा (Save Attendance Data)' : 'Save Attendance Data')}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MarkAttendance;
