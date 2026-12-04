import React, { useState } from 'react';
import {
  Building2,
  Tags,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  FolderKanban,
  ChevronDown,
  ChevronRight,
  Lock,
} from 'lucide-react';
import { COLOR_PALETTE } from '../utils/constants';

export default function EntitiesView({
  currentUser,
  tasks,
  companies,
  categories,
  projects = [],
  onCreateCompany,
  onUpdateCompany,
  onDeleteCompany,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
}) {
  const isAdmin = currentUser?.role === 'admin';
  const canManageProjects = ['admin', 'manager', 'team_leader'].includes(currentUser?.role);

  const [compName, setCompName] = useState('');
  const [compColor, setCompColor] = useState(COLOR_PALETTE[1]);
  const [editingCompId, setEditingCompId] = useState(null);
  const [editingCompData, setEditingCompData] = useState({});

  const [expandedProjects, setExpandedProjects] = useState({});
  const [newProjectNames, setNewProjectNames] = useState({});
  const [editingProjId, setEditingProjId] = useState(null);
  const [editingProjName, setEditingProjName] = useState('');

  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState(COLOR_PALETTE[0]);
  const [editingCatId, setEditingCatId] = useState(null);
  const [editingCatData, setEditingCatData] = useState({});

  async function handleAddCompany(e) {
    e.preventDefault();
    if (!compName.trim() || !isAdmin) return;
    await onCreateCompany({ name: compName.trim(), color: compColor });
    setCompName('');
  }

  async function handleAddCategory(e) {
    e.preventDefault();
    if (!catName.trim() || !isAdmin) return;
    await onCreateCategory({ name: catName.trim(), color: catColor });
    setCatName('');
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Companies, Projects &amp; Categories
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage Company entities, nested Projects, and Company / POC categories.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Companies & Projects Card (2 cols on lg) */}
        <div className="lg:col-span-2 ui-card p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="rounded-xl bg-blue-500/12 p-2 text-blue-600 dark:text-blue-400">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Companies &amp; Projects ({companies.length})
                </h2>
                <p className="text-xs text-slate-400">
                  Core companies with optional nested projects
                </p>
              </div>
            </div>
            {!isAdmin && (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <Lock className="h-3 w-3" />
                {canManageProjects ? 'Projects editable' : 'Read-only'}
              </span>
            )}
          </div>

          {isAdmin && (
            <form onSubmit={handleAddCompany} className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={compName}
                  onChange={(e) => setCompName(e.target.value)}
                  placeholder="Add company name..."
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-slate-400 mr-1">Color:</span>
                {COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCompColor(c)}
                    className={`h-4.5 w-4.5 rounded-full transition-transform cursor-pointer ${
                      compColor === c ? 'scale-115 ring-2 ring-offset-2 ring-indigo-500 dark:ring-offset-slate-900' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {companies.map((item) => {
              const count = tasks.filter((t) => t.companyId === item.id).length;
              const itemProjects = projects.filter((p) => p.companyId === item.id);
              const isEditing = editingCompId === item.id;
              const isProjOpen = Boolean(expandedProjects[item.id]);

              return (
                <div key={item.id} className="py-3 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    {isEditing ? (
                      <div className="flex-1 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={editingCompData.name}
                          onChange={(e) => setEditingCompData((p) => ({ ...p, name: e.target.value }))}
                          className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs"
                        />
                        <input
                          type="color"
                          value={editingCompData.color}
                          onChange={(e) => setEditingCompData((p) => ({ ...p, color: e.target.value }))}
                          className="h-7 w-8 rounded cursor-pointer"
                        />
                        <button
                          onClick={async () => {
                            await onUpdateCompany(item.id, editingCompData);
                            setEditingCompId(null);
                          }}
                          className="p-1 text-emerald-600 cursor-pointer"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button onClick={() => setEditingCompId(null)} className="p-1 text-slate-400 cursor-pointer">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {item.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedProjects((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                            }
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                              isProjOpen || itemProjects.length > 0
                                ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-700'
                            }`}
                            title="View / Manage projects"
                          >
                            {isProjOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                            <FolderKanban className="h-3 w-3" />
                            <span>{itemProjects.length} projects</span>
                          </button>
                          <span className="text-xs text-slate-400">{count}t</span>
                          {isAdmin && (
                            <>
                              <button
                                onClick={() => {
                                  setEditingCompId(item.id);
                                  setEditingCompData({ name: item.name, color: item.color });
                                }}
                                className="p-1 text-slate-400 hover:text-indigo-600 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => onDeleteCompany(item.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {isProjOpen && (
                    <div className="ml-5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 p-3 space-y-2">
                      {canManageProjects && (
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={newProjectNames[item.id] || ''}
                            onChange={(e) =>
                              setNewProjectNames((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            onKeyDown={async (e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const val = (newProjectNames[item.id] || '').trim();
                                if (!val) return;
                                await onCreateProject({ name: val, companyId: item.id, color: item.color });
                                setNewProjectNames((prev) => ({ ...prev, [item.id]: '' }));
                              }
                            }}
                            placeholder={`Add project under ${item.name}...`}
                            className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const val = (newProjectNames[item.id] || '').trim();
                              if (!val) return;
                              await onCreateProject({ name: val, companyId: item.id, color: item.color });
                              setNewProjectNames((prev) => ({ ...prev, [item.id]: '' }));
                            }}
                            className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer shrink-0"
                          >
                            Add
                          </button>
                        </div>
                      )}

                      {itemProjects.length === 0 ? (
                        <p className="text-[11px] text-slate-400 px-1">No projects yet (optional).</p>
                      ) : (
                        <div className="space-y-1">
                          {itemProjects.map((proj) => {
                            const pTaskCount = tasks.filter((t) => t.projectId === proj.id).length;
                            const editingThis = editingProjId === proj.id;
                            return (
                              <div
                                key={proj.id}
                                className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs border border-slate-200/60 dark:border-slate-800"
                              >
                                {editingThis ? (
                                  <div className="flex-1 flex items-center gap-1.5">
                                    <input
                                      type="text"
                                      value={editingProjName}
                                      onChange={(e) => setEditingProjName(e.target.value)}
                                      className="flex-1 min-w-0 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-xs"
                                    />
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if (editingProjName.trim()) {
                                          await onUpdateProject(proj.id, { name: editingProjName.trim() });
                                        }
                                        setEditingProjId(null);
                                      }}
                                      className="text-emerald-600 cursor-pointer"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingProjId(null)}
                                      className="text-slate-400 cursor-pointer"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <span className="flex items-center gap-1.5 min-w-0 text-xs font-medium text-slate-700 dark:text-slate-200">
                                      <FolderKanban className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                                      <span className="truncate">{proj.name}</span>
                                    </span>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span className="text-[11px] text-slate-400">{pTaskCount}t</span>
                                      {canManageProjects && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingProjId(proj.id);
                                              setEditingProjName(proj.name);
                                            }}
                                            className="text-slate-400 hover:text-indigo-600 cursor-pointer"
                                          >
                                            <Pencil className="h-3 w-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => onDeleteProject(proj.id)}
                                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                          >
                                            <Trash2 className="h-3 w-3" />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Categories Card */}
        <div className="ui-card p-5 space-y-5">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-emerald-500/12 p-2 text-emerald-600 dark:text-emerald-400">
              <Tags className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Categories ({categories.length})
              </h2>
              <p className="text-xs text-slate-400">Company &amp; POC workstreams</p>
            </div>
          </div>

          {isAdmin && (
            <form onSubmit={handleAddCategory} className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Custom category name..."
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-slate-400 mr-1">Color:</span>
                {COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCatColor(c)}
                    className={`h-4.5 w-4.5 rounded-full transition-transform cursor-pointer ${
                      catColor === c ? 'scale-115 ring-2 ring-offset-2 ring-indigo-500 dark:ring-offset-slate-900' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {categories.map((cat) => {
              const count = tasks.filter((t) => t.categoryId === cat.id).length;
              const isEditing = editingCatId === cat.id;

              return (
                <div key={cat.id} className="py-2.5 flex items-center justify-between gap-3">
                  {isEditing ? (
                    <div className="flex-1 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={editingCatData.name}
                        onChange={(e) => setEditingCatData((p) => ({ ...p, name: e.target.value }))}
                        className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs"
                      />
                      <input
                        type="color"
                        value={editingCatData.color}
                        onChange={(e) => setEditingCatData((p) => ({ ...p, color: e.target.value }))}
                        className="h-7 w-8 rounded cursor-pointer"
                      />
                      <button
                        onClick={async () => {
                          await onUpdateCategory(cat.id, editingCatData);
                          setEditingCatId(null);
                        }}
                        className="p-1 text-emerald-600 cursor-pointer"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button onClick={() => setEditingCatId(null)} className="p-1 text-slate-400 cursor-pointer">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {cat.name}
                        </span>
                        {cat.isSystem && (
                          <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                            Core
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">{count} tasks</span>
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => {
                                setEditingCatId(cat.id);
                                setEditingCatData({ name: cat.name, color: cat.color });
                              }}
                              className="p-1 text-slate-400 hover:text-indigo-600 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {!cat.isSystem && (
                              <button
                                onClick={() => onDeleteCategory(cat.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
