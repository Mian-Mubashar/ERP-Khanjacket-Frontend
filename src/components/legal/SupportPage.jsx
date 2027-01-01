import React from 'react';
import { Link } from 'react-router-dom';
import { LifeBuoy, Phone, Mail, MapPin, ShieldCheck, Trash2, HelpCircle } from 'lucide-react';
import { PublicLegalLayout } from './PublicLegalLayout';

export const SupportPage = () => {
  return (
    <PublicLegalLayout activeSlug="support">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-6 sm:p-8 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-bold mb-3">
            <LifeBuoy className="w-3.5 h-3.5" />
            <span>App Support</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Khan Jacket House — Support &amp; Help Center
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2">
            Official support information for the Khan Jacket House iOS, Android, and Web Warehouse Management portal.
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <Phone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Phone &amp; WhatsApp</span>
              </div>
              <p className="text-xs font-mono text-slate-700 dark:text-slate-300">+92 334 6582412</p>
              <p className="text-[11px] text-slate-500">Mon – Sat, 10:00 AM – 8:00 PM PKT</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <Mail className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Email Support</span>
              </div>
              <p className="text-xs font-mono text-slate-700 dark:text-slate-300">admin@khanclothes.com</p>
              <p className="text-[11px] text-slate-500">Account access &amp; technical support</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <MapPin className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Central Warehouse</span>
              </div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Khan Jacket House</p>
              <p className="text-[11px] text-slate-500">Shahdra / Lahore, Pakistan</p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Frequently Asked Questions</span>
            </h2>
            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="font-bold text-slate-900 dark:text-white">How do I sign in to the app?</div>
                <p className="text-slate-600 dark:text-slate-400 mt-1 text-xs">
                  Use the email address and password assigned by your Khan Jacket House administrator. If your password needs resetting, contact warehouse administration on +92 334 6582412.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="font-bold text-slate-900 dark:text-white">How do I delete my account?</div>
                <p className="text-slate-600 dark:text-slate-400 mt-1 text-xs">
                  In the mobile app, open <strong>Profile → Delete Account</strong> and confirm with your password. You can also delete your account directly from the public{' '}
                  <Link to="/delete-account" className="text-rose-600 dark:text-rose-400 font-semibold hover:underline">
                    Account Deletion page
                  </Link>.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Link
              to="/privacy-policy"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-bold"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>View Privacy Policy</span>
            </Link>
            <Link
              to="/delete-account"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Account</span>
            </Link>
          </div>
        </div>
      </div>
    </PublicLegalLayout>
  );
};
