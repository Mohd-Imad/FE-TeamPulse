import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, Download, RotateCcw, Copy, Check, Database, RefreshCw } from 'lucide-react';
import { api } from '../api/client';

const LIVE_POLL_INTERVAL_MS = 5000;
const SHOW_DEV_DEMO_RESET = import.meta.env.DEV;

export default function DbBackupModal({
  isOpen,
  currentUser,
  workspace,
  onClose,
  onResetWorkspace,
}) {
  const [liveData, setLiveData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');
  const requestSeqRef = useRef(0);

  const isAdmin = currentUser?.role === 'admin';

  const fetchLiveInspector = useCallback(async ({ silent = false } = {}) => {
    if (!isAdmin || !isOpen) return;
    const reqId = ++requestSeqRef.current;
    if (!silent) setLoading(true);
    try {
      const data = await api.getWorkspaceInspector();
      if (reqId !== requestSeqRef.current) return;
      setLiveData(data);
      setError('');
    } catch (err) {
      if (reqId !== requestSeqRef.current) return;
      setError(err.message || 'Failed to load live workspace data.');
    } finally {
      if (reqId === requestSeqRef.current && !silent) setLoading(false);
    }
  }, [isAdmin, isOpen]);

  useEffect(() => {
    if (!isOpen || !isAdmin) {
      requestSeqRef.current += 1;
      setLiveData(null);
      setError('');
      setLoading(false);
      return undefined;
    }

    fetchLiveInspector();
    const timer = setInterval(() => {
      fetchLiveInspector({ silent: true });
    }, LIVE_POLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [isOpen, isAdmin, fetchLiveInspector]);

  if (!isOpen || !isAdmin) return null;

  const formattedJson = liveData ? JSON.stringify(liveData, null, 2) : '';

  function handleCopy() {
    if (!formattedJson) return;
    navigator.clipboard.writeText(formattedJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleExport() {
    setError('');
    try {
      const blob = await api.exportWorkspace();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'fe-teampulse-mongodb-export.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || 'Export failed.');
    }
  }

  async function handleReset() {
    setError('');
    setResetting(true);
    try {
      await onResetWorkspace();
      onClose();
    } catch (err) {
      setError(err.message || 'Reset failed.');
    } finally {
      setResetting(false);
    }
  }

  const dbName = liveData?.meta?.database || workspace?.meta?.database || 'teampulse';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-fade-up max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-emerald-500/12 p-2 text-emerald-600 dark:text-emerald-400">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Workspace Data Inspector
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live • Admin Only
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Workspace: <code>{dbName}</code>
                {liveData?.meta?.updatedAt && (
                  <> • Synced {new Date(liveData.meta.updatedAt).toLocaleTimeString()}</>
                )}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export Workspace Snapshot
            </button>

            <button
              onClick={handleCopy}
              disabled={!formattedJson}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied!' : 'Copy JSON'}
            </button>

            <button
              onClick={() => fetchLiveInspector()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            {SHOW_DEV_DEMO_RESET && (
              <button
                onClick={handleReset}
                disabled={resetting}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 ml-auto cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {resetting ? 'Resetting...' : 'Reset Demo Hierarchy'}
              </button>
            )}
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-900 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <pre className="rounded-xl bg-slate-950 text-slate-200 p-4 text-[11px] leading-relaxed overflow-auto max-h-96 border border-slate-800">
            {loading && !liveData ? 'Loading live database snapshot...' : formattedJson}
          </pre>
        </div>
      </div>
    </div>
  );
}
