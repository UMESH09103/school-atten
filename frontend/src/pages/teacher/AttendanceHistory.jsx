import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { HiOutlineEye, HiOutlinePencil, HiOutlineCalendarDays } from 'react-icons/hi2';
import DataTable from '../../components/DataTable';
import api from '../../services/api';
import toast from 'react-hot-toast';

const AttendanceHistory = () => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
  const navigate = useNavigate();

  useEffect(() => { fetchHistory(); }, [currentPage]);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const res = await api.get('/attendance/history', {
        params: { ...dateRange, page: currentPage, limit: 15 }
      });
      setHistory(res.data.data);
      setTotalPages(res.data.totalPages);
    } catch (error) {
      toast.error('Failed to load attendance history');
    } finally {
      setLoading(false);
    }
  };

  const handleFilter = () => {
    setCurrentPage(1);
    fetchHistory();
  };

  const setQuickFilter = (type) => {
    const today = new Date();
    let start, end;

    switch (type) {
      case 'today':
        start = end = today.toISOString().split('T')[0];
        break;
      case 'yesterday':
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        start = end = yesterday.toISOString().split('T')[0];
        break;
      case 'week':
        const weekStart = new Date(today);
        weekStart.setDate(weekStart.getDate() - 7);
        start = weekStart.toISOString().split('T')[0];
        end = today.toISOString().split('T')[0];
        break;
      case 'month':
        const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
        start = monthStart.toISOString().split('T')[0];
        end = today.toISOString().split('T')[0];
        break;
      default:
        start = end = '';
    }

    setDateRange({ startDate: start, endDate: end });
    setCurrentPage(1);
    // Fetch with the new range
    setTimeout(() => fetchHistory(), 0);
  };

  const isToday = (date) => {
    const today = new Date().toISOString().split('T')[0];
    return new Date(date).toISOString().split('T')[0] === today;
  };

  const columns = [
    { header: 'Date', render: (row) => (
      <div className="flex items-center gap-2">
        <HiOutlineCalendarDays className="w-4 h-4 text-slate-400" />
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{new Date(row.date).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</p>
          {isToday(row.date) && (
            <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">Today</span>
          )}
        </div>
      </div>
    )},
    { header: 'Class', render: (row) => (
      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400">
        Std {row.standard?.name} - {row.division?.name}
      </span>
    )},
    { header: 'Present', render: (row) => <span className="font-semibold text-emerald-600">{row.totalPresent}</span> },
    { header: 'Absent', render: (row) => <span className="font-semibold text-red-500">{row.totalAbsent}</span> },
    { header: 'Leave', render: (row) => <span className="font-semibold text-amber-500">{row.totalLeave}</span> },
    { header: 'Total', render: (row) => (
      <span className="text-slate-700 dark:text-slate-300">{row.totalPresent + row.totalAbsent + row.totalLeave}</span>
    )},
    { header: 'Actions', width: '100px', render: (row) => (
      <div className="flex items-center gap-1">
        <button
          onClick={() => navigate(`/teacher/mark-attendance?standard=${row.standard?._id}&division=${row.division?._id}`)}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          title={isToday(row.date) ? 'Edit Attendance' : 'View'}
        >
          {isToday(row.date) ? (
            <HiOutlinePencil className="w-4 h-4 text-indigo-500" />
          ) : (
            <HiOutlineEye className="w-4 h-4 text-slate-500" />
          )}
        </button>
      </div>
    )}
  ];

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Attendance History</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">View past attendance records</p>
      </motion.div>

      {/* Quick Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {['today', 'yesterday', 'week', 'month'].map(type => (
          <button
            key={type}
            onClick={() => setQuickFilter(type)}
            className="px-4 py-2 rounded-xl text-sm font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-200 dark:hover:border-indigo-800 transition-all capitalize"
          >
            {type === 'week' ? 'This Week' : type === 'month' ? 'This Month' : type}
          </button>
        ))}
        <div className="flex items-center gap-2 ml-auto">
          <input type="date" value={dateRange.startDate} onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
            className="px-3 py-2 rounded-xl text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30" />
          <span className="text-slate-400">to</span>
          <input type="date" value={dateRange.endDate} onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
            className="px-3 py-2 rounded-xl text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30" />
          <button onClick={handleFilter} className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-indigo-500 hover:bg-indigo-600 transition-colors">
            Filter
          </button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={history}
        loading={loading}
        searchable={false}
        pagination={true}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
        emptyMessage="No attendance records found"
      />
    </div>
  );
};

export default AttendanceHistory;
