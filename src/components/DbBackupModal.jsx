import React, { useState } from 'react';
import { X, Download, RotateCcw, Copy, Check, Database } from 'lucide-react';
import { api } from '../api/client';

export default function DbBackupModal({ isOpen, workspace, onClose, onResetWorkspace }) {
  const [copied, setCopied] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const summaryPayload = {
    meta: workspace?.meta,
    counts: {
      users: workspace?.users?.length || 0,
      companies: workspace?.companies?.length || 0,
      projects: workspace?.projects?.length || 0,
      categories: workspace?.categories?.length || 0,
      tasks: workspace?.tasks?.length || 0,
      history: workspace?.history?.length || 0,
    },
    categories: workspace?.categories || [],
    companies: workspace?.companies || [],
    projects: workspace?.projects || [],
    tasks: workspace?.tasks || [],
  };

  const formattedJson = JSON.stringify(summaryPayload, null, 2);

  function handleCopy() {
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
      a.download = 'fe-teampulse-workspace-export.json';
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
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Workspace Data Inspector
              </h2>
              <p className="text-xs text-slate-400">
                Workspace: <code>{workspace?.meta?.database || 'teampulse'}</code>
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied!' : 'Copy JSON'}
            </button>

            <button
              onClick={handleReset}
              disabled={resetting}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 ml-auto cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {resetting ? 'Resetting...' : 'Reset Demo Hierarchy'}
            </button>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-900 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <pre className="rounded-xl bg-slate-950 text-slate-200 p-4 text-[11px] leading-relaxed overflow-auto max-h-96 border border-slate-800">
            {formattedJson}
          </pre>
        </div>
      </div>
    </div>
  );
}
