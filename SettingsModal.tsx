import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Cloud,
  CloudOff,
  Download,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  Shield,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type { AppSettings, AuthUser, CurrencyCode, Language, PendingSyncConflict, StorageStatus } from '../types';
import { t } from '../data/translations';
import { MAX_BACKUP_BYTES, parseAndValidateBackup, type RestoreSummary } from '../utils/backup';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (next: Partial<AppSettings>) => void;
  playerName: string;
  onUpdatePlayerName: (name: string) => void;
  onExportData: () => void | Promise<void>;
  onImportData: (
    rawJson: string
  ) =>
    | Promise<{ ok: boolean; error?: string; summary?: RestoreSummary }>
    | { ok: boolean; error?: string; summary?: RestoreSummary };
  onResetAllData: () => void | Promise<void>;
  authUser: AuthUser | null;
  storageStatus: StorageStatus | null;
  isSyncing: boolean;
  existingRecordCount: number;
  pendingSyncConflict: PendingSyncConflict | null;
  onResolveConflictMerge: () => Promise<{ ok: boolean; notice?: string; error?: string }>;
  onResolveConflictKeepServer: () => { ok: boolean; notice: string };
  onGoogleSignIn: () => Promise<{ ok: boolean; error?: string; notice?: string }>;
  onGoogleRedirectSignIn: () => Promise<{ ok: boolean; error?: string; notice?: string }>;
  onLogout: () => Promise<void>;
  onDeleteAccount: () => Promise<{ ok: boolean; error?: string; notice?: string }>;
  onSyncNow: () => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  playerName,
  onUpdatePlayerName,
  onExportData,
  onImportData,
  onResetAllData,
  authUser,
  storageStatus,
  isSyncing,
  existingRecordCount,
  pendingSyncConflict,
  onResolveConflictMerge,
  onResolveConflictKeepServer,
  onGoogleSignIn,
  onGoogleRedirectSignIn,
  onLogout,
  onDeleteAccount,
  onSyncNow,
}) => {
  const copy = t(settings.language).common;
  const syncCopy = copy.accountSync;
  const [nameInput, setNameInput] = useState(playerName);
  const [nameError, setNameError] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const [authLoading, setAuthLoading] = useState(false);
  const [authMsg, setAuthMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [conflictLoading, setConflictLoading] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    rawJson: string;
    summary: RestoreSummary;
  } | null>(null);
  const [confirmDeleteAcct, setConfirmDeleteAcct] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setNameInput(playerName);
      setNameError('');
      setStatusMsg(null);
      setConfirmReset(false);
      setAuthMsg(null);
      setPendingRestore(null);
      setConfirmDeleteAcct(false);
    }
  }, [isOpen, playerName]);

  if (!isOpen) return null;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (cleaned.length < 2 || cleaned.length > 24) {
      setNameError(
        settings.language === 'hi'
          ? 'नाम 2 से 24 अक्षरों के बीच होना चाहिए।'
          : 'Name must be between 2 and 24 characters.'
      );
      return;
    }
    setNameError('');
    onUpdatePlayerName(cleaned);
    setStatusMsg({
      type: 'ok',
      text: settings.language === 'hi' ? 'प्रोफ़ाइल सहेजी गई।' : 'Player profile saved.',
    });
  };

  const executeBackupImport = async (content: string) => {
    const res = await onImportData(content);
    if (res.ok) {
      const s = res.summary;
      const summaryText = s
        ? settings.language === 'hi'
          ? `बैकअप रिस्टोर हुआ (${s.tasks} कार्य, ${s.habits} आदतें, ${s.expenses} लेन-देन, ${s.notes} नोट्स, ${s.reminders} रिमाइंडर, ${s.aiThreads} AI चैट)।`
          : `Backup restored (${s.tasks} tasks, ${s.habits} habits, ${s.expenses} entries, ${s.notes} notes, ${s.reminders} reminders, ${s.aiThreads} AI chats).`
        : settings.language === 'hi'
          ? 'बैकअप सफलतापूर्वक रिस्टोर हुआ।'
          : 'Backup restored successfully.';
      setStatusMsg({ type: 'ok', text: summaryText });
    } else {
      setStatusMsg({
        type: 'err',
        text: res.error || (settings.language === 'hi' ? 'अमान्य बैकअप फ़ाइल।' : 'Invalid backup file.'),
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      setStatusMsg({
        type: 'err',
        text:
          settings.language === 'hi'
            ? 'फ़ाइल 2 MB की अधिकतम सीमा से बड़ी है।'
            : 'Backup file exceeds the 2 MB maximum limit.',
      });
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const validated = parseAndValidateBackup(content);
      if (!validated.ok) {
        setStatusMsg({
          type: 'err',
          text: settings.language === 'hi' ? validated.errorHi : validated.error,
        });
        return;
      }
      if (existingRecordCount > 0) {
        setPendingRestore({ rawJson: content, summary: validated.summary });
        return;
      }
      await executeBackupImport(content);
    };
    reader.onerror = () => {
      setStatusMsg({
        type: 'err',
        text: settings.language === 'hi' ? 'फ़ाइल पढ़ने में त्रुटि हुई।' : 'Could not read the selected file.',
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-lg rounded-t-3xl border border-white/10 bg-[#0D1426] p-6 shadow-2xl sm:rounded-2xl max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <h2 id="settings-modal-title" className="text-lg font-semibold text-white">
            {t(settings.language).nav.settings}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-white/5 hover:text-white transition-colors"
            aria-label={copy.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {/* Account & Cross-Device Sync Section */}
          <section className="rounded-xl border border-white/10 bg-[#070B14]/80 p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {authUser ? (
                  <Cloud className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                ) : (
                  <CloudOff className="h-4 w-4 text-slate-400" aria-hidden="true" />
                )}
                <h3 className="text-sm font-semibold text-white">{syncCopy.accountTitle}</h3>
              </div>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  authUser
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                    : 'bg-slate-500/15 text-slate-300 border border-white/10'
                }`}
              >
                {authUser ? syncCopy.syncedBadge : syncCopy.guestBadge}
              </span>
            </div>

            {authUser ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-400">{syncCopy.signedInAs}</p>
                    <p className="truncate text-sm font-semibold text-white">{authUser.displayName}</p>
                    <p className="truncate text-xs text-slate-300">{authUser.email}</p>
                  </div>
                  <UserCheck className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => void onSyncNow()}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl border border-indigo-400/25 bg-indigo-500/15 px-3 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-60 transition-colors"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>{isSyncing ? syncCopy.syncing : syncCopy.syncNow}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onLogout()}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{syncCopy.signOut}</span>
                  </button>
                </div>

                {pendingSyncConflict && (
                  <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 space-y-2.5">
                    <p className="text-xs font-semibold text-amber-200">{syncCopy.conflictTitle}</p>
                    <p className="text-[11px] text-amber-100/90 leading-relaxed">{syncCopy.conflictDesc}</p>
                    <div className="flex flex-wrap gap-3 text-[11px] text-slate-200">
                      <span>
                        {syncCopy.deviceItemsLabel}: <strong>{pendingSyncConflict.localCount}</strong>
                      </span>
                      <span>
                        {syncCopy.accountItemsLabel}: <strong>{pendingSyncConflict.serverCount}</strong>
                      </span>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <button
                        type="button"
                        disabled={conflictLoading}
                        onClick={async () => {
                          setConflictLoading(true);
                          try {
                            const r = await onResolveConflictMerge();
                            setAuthMsg({
                              type: r.ok ? 'ok' : 'err',
                              text: r.notice || r.error || syncCopy.conflictResolvedMerged,
                            });
                          } finally {
                            setConflictLoading(false);
                          }
                        }}
                        className="min-h-[38px] flex-1 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                      >
                        {syncCopy.mergeGuestBtn}
                      </button>
                      <button
                        type="button"
                        disabled={conflictLoading}
                        onClick={() => {
                          const r = onResolveConflictKeepServer();
                          setAuthMsg({ type: 'ok', text: r.notice });
                        }}
                        className="min-h-[38px] flex-1 rounded-lg border border-white/15 bg-white/[0.05] px-3 text-xs font-semibold text-slate-100 hover:bg-white/[0.1]"
                      >
                        {syncCopy.keepServerBtn}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <p className="text-[11px] text-slate-400">{syncCopy.twoWaySyncNote}</p>
                  {!confirmDeleteAcct && (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteAcct(true);
                        setAuthMsg(null);
                      }}
                      className="text-[11px] font-medium text-rose-400 hover:text-rose-300 transition-colors whitespace-nowrap"
                    >
                      {syncCopy.deleteAccountBtn}
                    </button>
                  )}
                </div>

                {confirmDeleteAcct && (
                  <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 space-y-2.5">
                    <p className="text-xs font-semibold text-rose-200">{syncCopy.deleteAccountTitle}</p>
                    <p className="text-[11px] text-rose-100/90 leading-relaxed">{syncCopy.deleteAccountDesc}</p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={deleteLoading}
                        onClick={async () => {
                          setDeleteLoading(true);
                          try {
                            const r = await onDeleteAccount();
                            if (r.ok) {
                              setConfirmDeleteAcct(false);
                              setAuthMsg({ type: 'ok', text: r.notice || syncCopy.accountDeletedNotice });
                            } else {
                              setAuthMsg({
                                type: 'err',
                                text: r.error || (settings.language === 'hi' ? 'खाता नहीं हटाया जा सका।' : 'Could not delete account.'),
                              });
                            }
                          } finally {
                            setDeleteLoading(false);
                          }
                        }}
                        className="min-h-[36px] flex-1 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
                      >
                        {deleteLoading ? '...' : syncCopy.deleteAccountConfirmBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAcct(false)}
                        className="min-h-[36px] rounded-lg border border-white/15 px-3 text-xs font-medium text-slate-200 hover:bg-white/5"
                      >
                        {copy.cancel}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-300 leading-relaxed">{syncCopy.guestDesc}</p>

                <button
                  type="button"
                  disabled={authLoading}
                  onClick={async () => {
                    setAuthLoading(true);
                    setAuthMsg(null);
                    try {
                      const r = await onGoogleSignIn();
                      if (r.ok) {
                        setAuthMsg({
                          type: 'ok',
                          text:
                            r.notice ||
                            (settings.language === 'hi'
                              ? 'Google खाता सफलतापूर्वक सिंक हुआ।'
                              : 'Signed in with Google and synced.'),
                        });
                      } else if (r.error) {
                        setAuthMsg({ type: 'err', text: r.error });
                      }
                    } finally {
                      setAuthLoading(false);
                    }
                  }}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-3 rounded-xl bg-white px-4 text-sm font-semibold text-slate-900 shadow-sm hover:bg-slate-100 disabled:opacity-60 transition-colors"
                >
                  {authLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-slate-700" />
                  ) : (
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                  )}
                  <span>{syncCopy.continueWithGoogle}</span>
                </button>

                {typeof window !== 'undefined' && window.self === window.top && (
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={async () => {
                      setAuthLoading(true);
                      setAuthMsg(null);
                      try {
                        const r = await onGoogleRedirectSignIn();
                        if (!r.ok && r.error) {
                          setAuthMsg({ type: 'err', text: r.error });
                        }
                      } finally {
                        setAuthLoading(false);
                      }
                    }}
                    className="w-full text-center text-[11px] font-medium text-indigo-300 hover:text-indigo-200 underline underline-offset-2 disabled:opacity-60"
                  >
                    {syncCopy.googleRedirectFallback}
                  </button>
                )}
              </div>
            )}

            {authMsg && (
              <div
                role="status"
                className={`flex items-start gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
                  authMsg.type === 'ok'
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                    : 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
                }`}
              >
                {authMsg.type === 'ok' ? (
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                )}
                <span>{authMsg.text}</span>
              </div>
            )}

            {authUser ? (
              storageStatus && (
                <div className="rounded-lg border border-indigo-400/20 bg-indigo-500/[0.06] px-3 py-2 text-[11px] text-indigo-100/90 leading-relaxed">
                  {!authUser.emailVerified
                    ? syncCopy.unverifiedAccountNote
                    : storageStatus.durableAcrossRedeploys
                      ? syncCopy.persistentDiskNote
                      : syncCopy.ephemeralHostingNote}
                </div>
              )
            ) : (
              <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-slate-300 leading-relaxed">
                {syncCopy.guestStorageNote}
              </div>
            )}
          </section>

          <div className="flex items-start gap-3 rounded-xl border border-indigo-400/20 bg-indigo-500/[0.07] p-3.5 text-xs text-slate-300 leading-relaxed">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" aria-hidden="true" />
            <span>{copy.privacyNote}</span>
          </div>

          <details className="rounded-xl border border-white/10 bg-[#070B14]/70 px-3.5 py-2.5 text-xs text-slate-300">
            <summary className="cursor-pointer select-none font-semibold text-indigo-200 hover:text-white transition-colors">
              {copy.legal.title}
            </summary>
            <div className="mt-2.5 space-y-2 border-t border-white/[0.08] pt-2.5 text-[11px] leading-relaxed text-slate-300">
              <p className="text-slate-400">{copy.legal.summary}</p>
              <ul className="list-disc space-y-1.5 pl-4">
                {copy.legal.points.map((pt, idx) => (
                  <li key={idx}>{pt}</li>
                ))}
              </ul>
            </div>
          </details>

          <form onSubmit={handleSaveName} className="space-y-2">
            <label htmlFor="player-name-input" className="block text-xs font-medium text-slate-300">
              {copy.playerName}
            </label>
            <div className="flex gap-2">
              <input
                id="player-name-input"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={24}
                className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-[#070B14] px-3.5 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
                placeholder="Aarav"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
              >
                {copy.save}
              </button>
            </div>
            {nameError && <p className="text-xs text-rose-400">{nameError}</p>}
          </form>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-medium text-slate-300 mb-2">{copy.language}</span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#070B14] p-1 border border-white/10">
                {(['en', 'hi'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => onUpdateSettings({ language: lang })}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                      settings.language === lang
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {lang === 'en' ? 'English' : 'हिंदी'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="currency-select" className="block text-xs font-medium text-slate-300 mb-2">
                {copy.currency}
              </label>
              <select
                id="currency-select"
                value={settings.currency}
                onChange={(e) => onUpdateSettings({ currency: e.target.value as CurrencyCode })}
                className="min-h-[48px] w-full rounded-xl border border-white/10 bg-[#070B14] px-3 text-sm text-white focus:border-indigo-400 focus:outline-none"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-white/[0.08] pt-4">
            {pendingRestore && (
              <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 space-y-2.5">
                <p className="text-xs font-semibold text-amber-200">{syncCopy.restoreOverwriteTitle}</p>
                <p className="text-[11px] text-amber-100/90 leading-relaxed">{syncCopy.restoreOverwriteDesc}</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const raw = pendingRestore.rawJson;
                      setPendingRestore(null);
                      await executeBackupImport(raw);
                    }}
                    className="min-h-[38px] flex-1 rounded-lg bg-amber-500 px-3 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                  >
                    {syncCopy.confirmRestoreBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingRestore(null)}
                    className="min-h-[38px] rounded-lg border border-white/15 px-3 text-xs font-medium text-slate-200 hover:bg-white/5"
                  >
                    {copy.cancel}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void onExportData()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs font-semibold text-slate-100 hover:bg-white/[0.08] transition-colors"
              >
                <Download className="h-4 w-4 text-blue-400" aria-hidden="true" />
                <span>{copy.exportJson}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs font-semibold text-slate-100 hover:bg-white/[0.08] transition-colors"
              >
                <Upload className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                <span>{copy.importJson}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition-colors"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{copy.clearAll}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 p-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onResetAllData();
                    setConfirmReset(false);
                    setStatusMsg({
                      type: 'ok',
                      text: settings.language === 'hi' ? 'डेटा रीसेट किया गया।' : 'Workspace data reset.',
                    });
                  }}
                  className="min-h-[40px] flex-1 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  {copy.confirmClear}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[40px] rounded-lg border border-white/15 px-3 text-xs font-medium text-slate-200 hover:bg-white/5"
                >
                  {copy.cancel}
                </button>
              </div>
            )}
          </div>

          {statusMsg && (
            <div
              role="status"
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                  : 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
              }`}
            >
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{statusMsg.text}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
