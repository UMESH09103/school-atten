import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  HiOutlineEnvelope, HiOutlineLockClosed, HiOutlineEye,
  HiOutlineEyeSlash, HiOutlineBookOpen, HiOutlineSun, HiOutlineMoon
} from 'react-icons/hi2';
import LanguageSwitcher from '../../components/LanguageSwitcher';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { darkMode, toggleTheme } = useTheme();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error(t('login.fillAllFields', 'Please fill in all fields'));
      return;
    }

    setLoading(true);
    try {
      const user = await login(email, password);
      toast.success(t('login.welcomeBack', { name: user.name, defaultValue: `Welcome back, ${user.name}!` }));
      navigate(user.role === 'admin' ? '/admin/dashboard' : '/teacher/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.message || t('login.loginFailed', 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
      {/* Background decoration */}
      <div className="absolute inset-0">
        <div className="absolute top-0 -left-40 w-96 h-96 bg-indigo-400/20 dark:bg-indigo-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 -right-40 w-96 h-96 bg-purple-400/20 dark:bg-purple-600/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-300/10 dark:bg-indigo-700/5 rounded-full blur-3xl" />
      </div>

      {/* Top Controls: Language Switcher & Theme Toggle */}
      <div className="absolute top-6 right-6 flex items-center gap-3 z-10">
        <LanguageSwitcher />
        <button
          onClick={toggleTheme}
          className="p-2 rounded-xl bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border border-slate-200/60 dark:border-slate-700/60 shadow-lg hover:scale-105 transition-all"
          aria-label={t('topbar.toggleTheme', 'Toggle theme')}
        >
          {darkMode ? <HiOutlineSun className="w-5 h-5 text-amber-400" /> : <HiOutlineMoon className="w-5 h-5 text-slate-600" />}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative w-full max-w-md mx-4"
      >
        {/* Card */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-2xl rounded-3xl border border-slate-200/60 dark:border-slate-700/40 shadow-2xl shadow-slate-200/40 dark:shadow-slate-900/60 p-8">
          {/* Logo */}
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
            className="flex flex-col items-center mb-6 text-center"
          >
            <img
              src="/school-logo.png"
              alt="School Emblem"
              className="w-24 h-24 object-contain mb-3 drop-shadow-md hover:scale-105 transition-transform"
            />
            <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
              {t('login.title')}
            </h1>
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mt-1">
              {t('login.subtitle')}
            </p>
          </motion.div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t('login.emailLabel', 'Email Address')}
              </label>
              <div className="relative">
                <HiOutlineEnvelope className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('login.emailPlaceholder', 'Enter your email')}
                  className="w-full pl-11 pr-4 py-3 rounded-xl text-sm
                    bg-slate-50 dark:bg-slate-800/50
                    border border-slate-200 dark:border-slate-700
                    text-slate-900 dark:text-white
                    placeholder-slate-400
                    focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500
                    transition-all duration-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {t('login.passwordLabel', 'Password')}
              </label>
              <div className="relative">
                <HiOutlineLockClosed className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('login.passwordPlaceholder', 'Enter your password')}
                  className="w-full pl-11 pr-11 py-3 rounded-xl text-sm
                    bg-slate-50 dark:bg-slate-800/50
                    border border-slate-200 dark:border-slate-700
                    text-slate-900 dark:text-white
                    placeholder-slate-400
                    focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500
                    transition-all duration-200"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                >
                  {showPassword ? <HiOutlineEyeSlash className="w-5 h-5" /> : <HiOutlineEye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-sm font-semibold text-white
                bg-gradient-to-r from-indigo-500 to-purple-600
                hover:from-indigo-600 hover:to-purple-700
                shadow-lg shadow-indigo-500/25
                disabled:opacity-60 disabled:cursor-not-allowed
                transition-all duration-200 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {t('login.signingIn', 'Signing in...')}
                </>
              ) : (
                t('login.signIn', 'Sign In')
              )}
            </motion.button>
          </form>

          <p className="text-center text-xs text-slate-400 dark:text-slate-500 mt-6">
            {t('login.contactAdmin', 'Contact your administrator for account access')}
          </p>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
