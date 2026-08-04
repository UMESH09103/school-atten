import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { HiOutlineArrowDownTray, HiOutlineDocumentArrowDown, HiOutlineFunnel, HiOutlineChartBar } from 'react-icons/hi2';
import DataTable from '../../components/DataTable';
import StatsCard from '../../components/StatsCard';
import api from '../../services/api';
import toast from 'react-hot-toast';

const Reports = () => {
  const { t } = useTranslation();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [standards, setStandards] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [summary, setSummary] = useState({ totalPresent: 0, totalAbsent: 0, totalLeave: 0, percentage: 0, attendancePercentage: 0 });

  const [filters, setFilters] = useState({
    startDate: new Date(new Date().setDate(1)).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    standard: '',
    division: '',
    teacher: ''
  });

  useEffect(() => {
    fetchMetadata();
  }, []);

  useEffect(() => {
    fetchReports();
  }, [filters]);

  const fetchMetadata = async () => {
    try {
      const [stdRes, divRes, teachRes] = await Promise.all([
        api.get('/standards'),
        api.get('/divisions'),
        api.get('/teachers')
      ]);
      setStandards(stdRes.data.data);
      setDivisions(divRes.data.data);
      setTeachers(teachRes.data.data);
    } catch (error) {
      console.error('Failed to load metadata');
    }
  };

  const fetchReports = async () => {
    try {
      setLoading(true);
      const res = await api.get('/reports', { params: filters });
      setReports(res.data.data);
      if (res.data.summary) {
        setSummary(res.data.summary);
      }
    } catch (error) {
      toast.error(t('common.error', 'Failed to load reports'));
    } finally {
      setLoading(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      const res = await api.get('/reports/export/excel', { params: filters, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `attendance_report_${filters.startDate}_to_${filters.endDate}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success(t('common.success', 'Excel exported successfully'));
    } catch (error) {
      toast.error(t('common.error', 'Excel export failed'));
    }
  };

  const handleExportPDF = async () => {
    try {
      const res = await api.get('/reports/export/pdf', { params: filters, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `attendance_report_${filters.startDate}_to_${filters.endDate}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success(t('common.success', 'PDF exported successfully'));
    } catch (error) {
      toast.error(t('common.error', 'PDF export failed'));
    }
  };

  const columns = [
    { header: t('history.date', 'Date'), accessor: 'date', render: (row) => new Date(row.date).toLocaleDateString() },
    { header: t('history.class', 'Class'), render: (row) => `Std ${row.standard?.name}-${row.division?.name}` },
    { header: t('teachers.fullName', 'Full Name'), render: (row) => row.teacher?.fullName || 'N/A' },
    { header: t('history.present', 'Present'), accessor: 'totalPresent', render: (row) => <span className="text-emerald-600 font-semibold">{row.totalPresent || 0}</span> },
    { header: t('history.absent', 'Absent'), accessor: 'totalAbsent', render: (row) => <span className="text-red-600 font-semibold">{row.totalAbsent || 0}</span> },
    { header: t('history.leave', 'Leave'), accessor: 'totalLeave', render: (row) => <span className="text-amber-600 font-semibold">{row.totalLeave || 0}</span> },
    {
      header: t('reports.attendancePct', 'Attendance %'),
      render: (row) => {
        const totalStudents = (row.totalPresent || 0) + (row.totalAbsent || 0) + (row.totalLeave || 0);
        const pctNum = totalStudents > 0 ? ((row.totalPresent / totalStudents) * 100) : 0;
        const pctFormatted = pctNum.toFixed(1);
        
        return (
          <span className={`font-mono font-bold px-2.5 py-1 rounded-full text-xs inline-block ${
            pctNum >= 75
              ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400'
              : pctNum >= 50
              ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400'
              : 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400'
          }`}>
            {pctFormatted}%
          </span>
        );
      }
    }
  ];

  const overallPercentage = summary.attendancePercentage !== undefined
    ? summary.attendancePercentage
    : (summary.percentage !== undefined ? summary.percentage : 0);

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{t('reports.title', 'Reports')}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t('reports.subtitle', 'View and export attendance reports')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleExportExcel} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-emerald-700 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 transition-colors">
            <HiOutlineArrowDownTray className="w-4 h-4" />
            {t('reports.excel', 'Excel')}
          </button>
          <button onClick={handleExportPDF} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-rose-700 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition-colors">
            <HiOutlineDocumentArrowDown className="w-4 h-4" />
            {t('reports.pdf', 'PDF')}
          </button>
        </div>
      </motion.div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatsCard title={t('reports.totalPresent', 'Total Present')} value={summary.totalPresent || 0} color="emerald" />
        <StatsCard title={t('reports.totalAbsent', 'Total Absent')} value={summary.totalAbsent || 0} color="rose" />
        <StatsCard title={t('reports.totalLeave', 'Total Leave')} value={summary.totalLeave || 0} color="amber" />
        <StatsCard title={t('reports.attendancePct', 'Attendance %')} value={`${overallPercentage}%`} icon={HiOutlineChartBar} color="indigo" />
      </div>

      {/* Filter Card */}
      <div className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-200/60 dark:border-slate-700/40 p-5 backdrop-blur-xl space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300 border-b border-slate-200/60 dark:border-slate-700/40 pb-3">
          <HiOutlineFunnel className="w-4 h-4 text-indigo-500" />
          <span>{t('reports.filters', 'Filters')}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">{t('history.date', 'Start Date')}</label>
            <input type="date" value={filters.startDate} onChange={(e) => setFilters({ ...filters, startDate: e.target.value })} className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{t('history.date', 'End Date')}</label>
            <input type="date" value={filters.endDate} onChange={(e) => setFilters({ ...filters, endDate: e.target.value })} className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{t('teachers.standard', 'Standard')}</label>
            <select value={filters.standard} onChange={(e) => setFilters({ ...filters, standard: e.target.value })} className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
              <option value="">{t('reports.allStandards', 'All Standards')}</option>
              {standards.map(s => <option key={s._id} value={s._id}>Std {s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{t('teachers.division', 'Division')}</label>
            <select value={filters.division} onChange={(e) => setFilters({ ...filters, division: e.target.value })} className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
              <option value="">{t('reports.allDivisions', 'All Divisions')}</option>
              {divisions.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{t('teachers.fullName', 'Teacher')}</label>
            <select value={filters.teacher} onChange={(e) => setFilters({ ...filters, teacher: e.target.value })} className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
              <option value="">{t('reports.allTeachers', 'All Teachers')}</option>
              {teachers.map(tItem => <option key={tItem._id} value={tItem._id}>{tItem.fullName}</option>)}
            </select>
          </div>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={reports}
        loading={loading}
        emptyMessage={t('reports.noReports', 'No reports found for the selected filters')}
      />
    </div>
  );
};

export default Reports;
