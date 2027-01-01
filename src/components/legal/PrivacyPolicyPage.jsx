import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, Bell, Database, Trash2, Mail, Phone } from 'lucide-react';
import { PublicLegalLayout } from './PublicLegalLayout';

export const PrivacyPolicyPage = () => {
  return (
    <PublicLegalLayout activeSlug="privacy">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        {/* Hero Banner */}
        <div className="p-6 sm:p-8 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-bold mb-3">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Privacy Policy</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Khan Jacket House — Privacy Policy
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2">
            Effective Date: January 1, 2027 • Applies to the Khan Jacket House mobile application (iOS &amp; Android) and web portal (<span className="font-mono">khanjackethouse.com</span>).
          </p>
        </div>

        {/* Policy Body */}
        <div className="p-6 sm:p-8 space-y-7 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              1. Overview &amp; Scope
            </h2>
            <p>
              Khan Jacket House (<strong>Khan Clothes House</strong>, Shahdra / Lahore, Pakistan) operates a private wholesale inventory, warehouse dispatch, China consignment, and ledger management application for authorized company staff, managers, and administrators. This Privacy Policy explains what information is collected, how it is used and protected, and how users can permanently delete their account.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              2. Information We Collect
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">
                  <Lock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Account Credentials &amp; Profile</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Full name, business email address, assigned access role (Admin, Staff, or Viewer), encrypted password hash (bcrypt), optional profile avatar URL, and last login timestamp.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs uppercase tracking-wider">
                  <Bell className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Push Notification Tokens</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Device push tokens (Apple APNs / Firebase Cloud Messaging) and basic device platform metadata solely to deliver warehouse stock alerts and business notifications.
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <strong>Business Operations Data:</strong> Authorized users record garment articles, factory purchases, container clearance bills, outward dispatches, and wholesale shopkeeper ledger entries on behalf of Khan Jacket House.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              3. How We Use Information
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
              <li>Authenticate authorized users and enforce role-based access permissions.</li>
              <li>Synchronize warehouse stock, invoices, dispatches, and khata balances in real time between mobile and web portals.</li>
              <li>Deliver operational alerts and announcements via registered device push tokens.</li>
              <li>Maintain short-term security audit logs to protect company records against unauthorized edits.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              4. No Advertising, No Tracking, No Data Sale
            </h2>
            <p>
              Khan Jacket House does <strong>not</strong> sell, rent, or trade user data to third parties. The app contains <strong>no</strong> third-party advertising SDKs and does <strong>not</strong> track users across third-party apps or websites (Apple App Tracking Transparency / IDFA is not used). Push notifications use Apple APNs and Google Firebase solely for operational delivery.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>5. Security &amp; Automatic Data Retention</span>
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
              <li>All API traffic is transmitted over encrypted HTTPS/TLS connections; passwords are never stored in plain text (hashed with bcrypt).</li>
              <li>Operational notifications and announcements are automatically purged after <strong>10 days</strong>.</li>
              <li>Security audit log entries are automatically pruned on a <strong>15-day</strong> retention schedule (and capped at the latest 200 events).</li>
            </ul>
          </section>

          <section className="space-y-3 p-4 sm:p-5 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/60">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span>6. Account Deletion &amp; Your Choices</span>
            </h2>
            <p className="text-xs sm:text-sm">
              Any registered user can permanently delete their account at any time:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
              <li><strong>In the Mobile App (iOS &amp; Android):</strong> Open <em>Profile → Delete Account</em> and confirm deletion.</li>
              <li>
                <strong>On the Web:</strong> Visit our{' '}
                <Link to="/delete-account" className="font-bold text-rose-600 dark:text-rose-400 underline underline-offset-2">
                  Account Deletion Page
                </Link>{' '}
                (available without signing in first).
              </li>
            </ul>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Deleting your account immediately and permanently removes your user credentials, name, email, avatar, active sessions, and registered push notification tokens. Company-owned warehouse inventory, bills, and customer accounting records entered during employment remain part of Khan Jacket House&apos;s business ledger as required for financial recordkeeping.
            </p>
          </section>

          <section className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              7. Contact Us
            </h2>
            <p className="text-xs sm:text-sm">
              If you have questions about this Privacy Policy or your data, contact Khan Jacket House:
            </p>
            <div className="flex flex-wrap gap-4 pt-1 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <Phone className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>+92 334 6582412</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <Mail className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>admin@khanclothes.com</span>
              </span>
            </div>
          </section>
        </div>
      </div>
    </PublicLegalLayout>
  );
};
