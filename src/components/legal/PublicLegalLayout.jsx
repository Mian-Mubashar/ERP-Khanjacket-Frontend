import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, Trash2, LifeBuoy, ArrowLeft, LogIn, LayoutDashboard } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import logoImg from '../../images/khan jacket logo.png';

/**
 * Shared public layout for App Store Connect legal, privacy, support, and account deletion pages.
 * Accessible without authentication.
 */
export const PublicLegalLayout = ({ children, activeSlug = 'privacy' }) => {
  const { isAuthenticated } = useApp();
  const location = useLocation();

  const navItems = [
    { id: 'privacy', label: 'Privacy Policy', to: '/privacy-policy', icon: ShieldCheck },
    { id: 'delete', label: 'Delete Account', to: '/delete-account', icon: Trash2 },
    { id: 'support', label: 'App Support', to: '/support', icon: LifeBuoy }
  ];

  const isActive = (item) =>
    activeSlug === item.id || location.pathname === item.to;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur-md border-b border-slate-800 text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center justify-between gap-4">
            <Link to="/privacy-policy" className="flex items-center gap-3 group">
              <img
                src={logoImg}
                alt="Khan Jacket House"
                className="h-10 w-auto object-contain"
              />
              <div>
                <div className="text-sm font-extrabold tracking-wide uppercase text-white">
                  Khan Jacket House
                </div>
                <div className="text-[11px] text-slate-400">
                  Khan Clothes Pakistan • Official App Legal &amp; Support
                </div>
              </div>
            </Link>

            <Link
              to={isAuthenticated ? '/dashboard' : '/login'}
              className="sm:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700"
            >
              {isAuthenticated ? <LayoutDashboard className="w-3.5 h-3.5" /> : <LogIn className="w-3.5 h-3.5" />}
              <span>{isAuthenticated ? 'Portal' : 'Sign In'}</span>
            </Link>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
            <nav className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
              {navItems.map((item) => {
                const Icon = item.icon;
                const current = isActive(item);
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      current
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <Link
              to={isAuthenticated ? '/dashboard' : '/login'}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isAuthenticated ? 'Back to Portal' : 'Back to Sign In'}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {children}
      </main>

      {/* Public Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div>
            <span className="font-bold text-slate-700 dark:text-slate-200">KHAN JACKET HOUSE</span>
            <span className="mx-2">•</span>
            <span>Shahdra / Lahore, Pakistan</span>
            <span className="mx-2">•</span>
            <span>+92 334 6582412</span>
          </div>
          <div className="flex items-center gap-4 font-medium">
            <Link to="/privacy-policy" className="hover:text-blue-600 dark:hover:text-blue-400 hover:underline">
              Privacy Policy
            </Link>
            <Link to="/delete-account" className="hover:text-rose-600 dark:hover:text-rose-400 hover:underline">
              Account Deletion
            </Link>
            <Link to="/support" className="hover:text-blue-600 dark:hover:text-blue-400 hover:underline">
              Support
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
