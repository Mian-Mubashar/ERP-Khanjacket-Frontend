import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Mail,
  Eye,
  EyeOff,
  Smartphone,
  ShieldAlert
} from 'lucide-react';
import { PublicLegalLayout } from './PublicLegalLayout';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';

export const AccountDeletionPage = () => {
  const { isAuthenticated, currentUser, deleteAccount } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isDeleted, setIsDeleted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!confirmed) {
      setErrorMsg('Please confirm that you understand your user account will be permanently deleted.');
      return;
    }

    if (isAuthenticated && currentUser) {
      if (!password.trim()) {
        setErrorMsg('Please enter your account password to confirm deletion.');
        return;
      }
      setIsSubmitting(true);
      try {
        await deleteAccount(password);
        setIsDeleted(true);
        setPassword('');
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to delete account. Please verify your password.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both your registered email address and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.auth.deleteAccountPublic({
        email: email.trim(),
        password
      });
      setIsDeleted(true);
      setEmail('');
      setPassword('');
    } catch (err) {
      setErrorMsg(err?.message || 'Invalid email/password or server unreachable.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PublicLegalLayout activeSlug="delete">
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          {/* Header */}
          <div className="p-6 sm:p-8 border-b border-slate-200 dark:border-slate-800 bg-rose-50/40 dark:bg-rose-950/20">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-100 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold mb-3">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Account Deletion</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Delete Your Khan Jacket House Account
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-2">
              Use this public page or the in-app Profile option to permanently delete your user account and associated push notification tokens.
            </p>
          </div>

          <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column: Self-Service Deletion Form */}
            <div>
              {isDeleted ? (
                <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-4">
                  <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Account Permanently Deleted
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                      Your user profile, login credentials, active sessions, and registered push tokens have been permanently removed from our servers.
                    </p>
                  </div>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
                  >
                    Return to Sign In
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Confirm Permanent Account Deletion
                  </h2>

                  {isAuthenticated && currentUser ? (
                    <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs">
                      <div className="font-bold text-slate-900 dark:text-white">
                        Signed in as: {currentUser.name}
                      </div>
                      <div className="text-slate-600 dark:text-slate-400 mt-0.5 font-mono">
                        {currentUser.email} ({currentUser.role})
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                        Account Email Address *
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Enter your account email"
                          required
                          autoComplete="email"
                          className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-rose-500"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Password Confirmation *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        required
                        autoComplete="current-password"
                        className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-rose-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(prev => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                    <span>
                      I understand that deleting my account is permanent, immediately revokes portal and mobile access, and cannot be undone.
                    </span>
                  </label>

                  {errorMsg && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{isSubmitting ? 'Deleting Account...' : 'Permanently Delete Account'}</span>
                  </button>
                </form>
              )}
            </div>

            {/* Right Column: Data Scope & In-App Guide */}
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Delete Directly Inside the Mobile App</span>
                </div>
                <ol className="list-decimal pl-5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <li>Open the <strong>Khan Jacket House</strong> app on your iPhone or Android device.</li>
                  <li>Sign in and open <strong>All Menus → Profile</strong>.</li>
                  <li>Tap <strong>Delete Account</strong> at the bottom of the Profile screen.</li>
                  <li>Confirm deletion with your password to permanently erase your account.</li>
                </ol>
              </div>

              <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                  <ShieldAlert className="w-4 h-4" />
                  <span>What Gets Deleted vs. Retained</span>
                </div>
                <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  <li>
                    <strong>Permanently Deleted Immediately:</strong> User profile (name, email, avatar), encrypted password, authentication tokens, and registered mobile push notification tokens.
                  </li>
                  <li>
                    <strong>Retained Company Records:</strong> Central warehouse inventory, invoices, customer khatas, and supplier financial ledgers belong to Khan Jacket House and remain intact for accounting compliance.
                  </li>
                </ul>
              </div>

              <div className="text-xs text-slate-500 dark:text-slate-400">
                Need assistance? Call <strong>+92 334 6582412</strong> or review our{' '}
                <Link to="/privacy-policy" className="text-blue-600 dark:text-blue-400 font-semibold hover:underline">
                  Privacy Policy
                </Link>.
              </div>
            </div>
          </div>
        </div>
      </div>
    </PublicLegalLayout>
  );
};
