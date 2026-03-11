import { useState, useMemo, useCallback } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichAufgaben } from '@/lib/enrich';
import type { Aufgaben, SchnelleAufgabenerfassung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, Plus, Trash2, CheckSquare, Square, Flag, Clock, Tag, Zap, ChevronDown, ChevronRight, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { AufgabenDialog } from '@/components/dialogs/AufgabenDialog';
import { SchnelleAufgabenerfassungDialog } from '@/components/dialogs/SchnelleAufgabenerfassungDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { AI_PHOTO_SCAN } from '@/config/ai-features';
import { isToday, isPast, parseISO } from 'date-fns';

const PRIORITY_CONFIG: Record<string, { label: string; color: string; dot: string; order: number }> = {
  sehr_hoch: { label: 'Sehr hoch', color: 'text-rose-600', dot: 'bg-rose-500', order: 0 },
  hoch:      { label: 'Hoch',      color: 'text-orange-500', dot: 'bg-orange-500', order: 1 },
  mittel:    { label: 'Mittel',    color: 'text-amber-500',  dot: 'bg-amber-500',  order: 2 },
  niedrig:   { label: 'Niedrig',   color: 'text-muted-foreground', dot: 'bg-muted-foreground', order: 3 },
};

const FARBE_CONFIG: Record<string, string> = {
  rot:    'bg-rose-500',
  blau:   'bg-blue-500',
  gruen:  'bg-emerald-500',
  gelb:   'bg-amber-400',
  orange: 'bg-orange-500',
  lila:   'bg-violet-500',
  grau:   'bg-gray-400',
};

function getDueBadge(dateStr?: string) {
  if (!dateStr) return null;
  try {
    const d = parseISO(dateStr);
    if (isToday(d)) return { label: 'Heute fällig', cls: 'bg-amber-100 text-amber-700 border-amber-200' };
    if (isPast(d)) return { label: 'Überfällig', cls: 'bg-rose-100 text-rose-700 border-rose-200' };
  } catch { /* ignore */ }
  return null;
}

export default function DashboardOverview() {
  const {
    kategorien, aufgaben, schnelleAufgabenerfassung,
    kategorienMap,
    loading, error, fetchAll,
  } = useDashboardData();

  // All hooks BEFORE early returns
  const [aufgabenDialogOpen, setAufgabenDialogOpen] = useState(false);
  const [schnellDialogOpen, setSchnellDialogOpen] = useState(false);
  const [editAufgabe, setEditAufgabe] = useState<Aufgaben | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; type: 'aufgabe' | 'schnell' } | null>(null);
  const [filterKategorie, setFilterKategorie] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'offen' | 'erledigt'>('offen');
  const [searchText, setSearchText] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());
  const [togglingIds, setTogglingIds] = useState<Set<string>>(new Set());

  const enrichedAufgaben = useMemo(
    () => enrichAufgaben(aufgaben, { kategorienMap }),
    [aufgaben, kategorienMap]
  );

  const filteredAufgaben = useMemo(() => {
    return enrichedAufgaben.filter(a => {
      if (filterStatus === 'offen' && a.fields.aufgabe_erledigt) return false;
      if (filterStatus === 'erledigt' && !a.fields.aufgabe_erledigt) return false;
      if (filterKategorie !== 'all') {
        const id = extractRecordId(a.fields.aufgabe_kategorie);
        if (id !== filterKategorie) return false;
      }
      if (searchText) {
        const q = searchText.toLowerCase();
        const title = (a.fields.aufgabe_titel ?? '').toLowerCase();
        const desc = (a.fields.aufgabe_beschreibung ?? '').toLowerCase();
        if (!title.includes(q) && !desc.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedAufgaben, filterStatus, filterKategorie, searchText]);

  const groupedByCategory = useMemo(() => {
    const groups: Map<string, { kategorieName: string; farbe: string; tasks: typeof filteredAufgaben }> = new Map();
    const uncategorized = { kategorieName: 'Ohne Kategorie', farbe: 'grau', tasks: [] as typeof filteredAufgaben };

    filteredAufgaben.forEach(a => {
      const katId = extractRecordId(a.fields.aufgabe_kategorie);
      if (!katId) {
        uncategorized.tasks.push(a);
        return;
      }
      if (!groups.has(katId)) {
        const kat = kategorienMap.get(katId);
        groups.set(katId, {
          kategorieName: kat?.fields.kategorie_name ?? 'Unbekannt',
          farbe: kat?.fields.kategorie_farbe?.key ?? 'grau',
          tasks: [],
        });
      }
      groups.get(katId)!.tasks.push(a);
    });

    const result: Array<{ id: string; kategorieName: string; farbe: string; tasks: typeof filteredAufgaben }> = [];
    groups.forEach((v, k) => result.push({ id: k, ...v }));
    if (uncategorized.tasks.length > 0) result.push({ id: 'none', ...uncategorized });
    result.forEach(g => {
      g.tasks.sort((a, b) => {
        const pa = PRIORITY_CONFIG[a.fields.aufgabe_prioritaet?.key ?? '']?.order ?? 99;
        const pb = PRIORITY_CONFIG[b.fields.aufgabe_prioritaet?.key ?? '']?.order ?? 99;
        return pa - pb;
      });
    });
    return result;
  }, [filteredAufgaben, kategorienMap]);

  const stats = useMemo(() => {
    const total = aufgaben.length;
    const done = aufgaben.filter(a => a.fields.aufgabe_erledigt).length;
    const overdue = aufgaben.filter(a => {
      if (a.fields.aufgabe_erledigt) return false;
      const d = a.fields.aufgabe_faelligkeitsdatum;
      if (!d) return false;
      try { return isPast(parseISO(d)) && !isToday(parseISO(d)); } catch { return false; }
    }).length;
    const todayDue = aufgaben.filter(a => {
      if (a.fields.aufgabe_erledigt) return false;
      const d = a.fields.aufgabe_faelligkeitsdatum;
      if (!d) return false;
      try { return isToday(parseISO(d)); } catch { return false; }
    }).length;
    return { total, done, overdue, todayDue, open: total - done };
  }, [aufgaben]);

  const pendingSchnell = schnelleAufgabenerfassung.length;

  const handleToggleErledigt = useCallback(async (aufgabe: Aufgaben) => {
    if (togglingIds.has(aufgabe.record_id)) return;
    setTogglingIds(prev => new Set(prev).add(aufgabe.record_id));
    try {
      await LivingAppsService.updateAufgabenEntry(aufgabe.record_id, {
        aufgabe_erledigt: !aufgabe.fields.aufgabe_erledigt,
      });
      fetchAll();
    } finally {
      setTogglingIds(prev => { const s = new Set(prev); s.delete(aufgabe.record_id); return s; });
    }
  }, [togglingIds, fetchAll]);

  const handleDeleteConfirmed = useCallback(async () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'aufgabe') {
      await LivingAppsService.deleteAufgabenEntry(deleteTarget.id);
    } else {
      await LivingAppsService.deleteSchnelleAufgabenerfassungEntry(deleteTarget.id);
    }
    setDeleteTarget(null);
    fetchAll();
  }, [deleteTarget, fetchAll]);

  const toggleCategory = useCallback((id: string) => {
    setCollapsedCategories(prev => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id); else s.add(id);
      return s;
    });
  }, []);

  const handlePromoteSchnell = useCallback(async (schnell: SchnelleAufgabenerfassung) => {
    const fields: Aufgaben['fields'] = {
      aufgabe_titel: schnell.fields.schnell_titel,
      aufgabe_kategorie: schnell.fields.schnell_kategorie,
      aufgabe_faelligkeitsdatum: schnell.fields.schnell_faelligkeitsdatum,
      aufgabe_prioritaet: schnell.fields.schnell_prioritaet?.key as any,
    };
    await LivingAppsService.createAufgabenEntry(fields);
    await LivingAppsService.deleteSchnelleAufgabenerfassungEntry(schnell.record_id);
    fetchAll();
  }, [fetchAll]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const completionPct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;

  return (
    <div className="space-y-6 pb-12">

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Meine Aufgaben</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {stats.open} offen · {stats.done} erledigt
            {stats.overdue > 0 && <span className="text-rose-600 ml-2">· {stats.overdue} überfällig</span>}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setSchnellDialogOpen(true)}>
            <Zap size={14} className="mr-1.5" /> Schnellerfassung
          </Button>
          <Button size="sm" onClick={() => { setEditAufgabe(null); setAufgabenDialogOpen(true); }}>
            <Plus size={14} className="mr-1.5" /> Neue Aufgabe
          </Button>
        </div>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-card border p-4 space-y-1">
          <p className="text-xs text-muted-foreground font-medium">Gesamt</p>
          <p className="text-3xl font-bold">{stats.total}</p>
        </div>
        <div className="rounded-2xl bg-card border p-4 space-y-1">
          <p className="text-xs text-muted-foreground font-medium">Erledigt</p>
          <div className="flex items-end gap-2">
            <p className="text-3xl font-bold text-emerald-600">{stats.done}</p>
            {stats.total > 0 && <span className="text-sm text-muted-foreground mb-1">{completionPct}%</span>}
          </div>
        </div>
        <div className={`rounded-2xl border p-4 space-y-1 ${stats.todayDue > 0 ? 'bg-amber-50 border-amber-200' : 'bg-card'}`}>
          <p className="text-xs text-muted-foreground font-medium flex items-center gap-1"><Clock size={11} /> Heute fällig</p>
          <p className={`text-3xl font-bold ${stats.todayDue > 0 ? 'text-amber-600' : ''}`}>{stats.todayDue}</p>
        </div>
        <div className={`rounded-2xl border p-4 space-y-1 ${stats.overdue > 0 ? 'bg-rose-50 border-rose-200' : 'bg-card'}`}>
          <p className="text-xs text-muted-foreground font-medium flex items-center gap-1"><Flag size={11} /> Überfällig</p>
          <p className={`text-3xl font-bold ${stats.overdue > 0 ? 'text-rose-600' : ''}`}>{stats.overdue}</p>
        </div>
      </div>

      {/* Progress bar */}
      {stats.total > 0 && (
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Fortschritt</span>
            <span>{completionPct}%</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Schnelle Aufgabenerfassung inbox */}
      {schnelleAufgabenerfassung.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap size={15} className="text-amber-600" />
              <span className="text-sm font-semibold text-amber-800">Schnellerfassung</span>
              <Badge className="bg-amber-200 text-amber-800 border-none text-xs">{pendingSchnell}</Badge>
            </div>
            <Button variant="ghost" size="sm" className="text-xs text-amber-700 h-7 px-2" onClick={() => setSchnellDialogOpen(true)}>
              <Plus size={12} className="mr-1" /> Hinzufügen
            </Button>
          </div>
          <div className="space-y-1.5">
            {schnelleAufgabenerfassung.map(s => {
              const katId = extractRecordId(s.fields.schnell_kategorie);
              const kat = katId ? kategorienMap.get(katId) : null;
              const prio = PRIORITY_CONFIG[s.fields.schnell_prioritaet?.key ?? ''];
              return (
                <div key={s.record_id} className="flex items-center gap-3 bg-white rounded-xl px-3 py-2.5 border border-amber-100 group">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{s.fields.schnell_titel ?? '—'}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {kat && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <span className={`w-1.5 h-1.5 rounded-full ${FARBE_CONFIG[kat.fields.kategorie_farbe?.key ?? ''] ?? 'bg-gray-400'}`} />
                          {kat.fields.kategorie_name}
                        </span>
                      )}
                      {s.fields.schnell_faelligkeitsdatum && (
                        <span className="text-xs text-muted-foreground">{formatDate(s.fields.schnell_faelligkeitsdatum)}</span>
                      )}
                      {prio && <span className={`text-xs font-medium ${prio.color}`}>{prio.label}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost" size="sm"
                      className="h-7 px-2 text-xs text-emerald-700 hover:bg-emerald-50"
                      onClick={() => handlePromoteSchnell(s)}
                    >
                      → Aufgabe
                    </Button>
                    <Button
                      variant="ghost" size="icon"
                      className="h-7 w-7 text-destructive hover:bg-destructive/10"
                      onClick={() => setDeleteTarget({ id: s.record_id, type: 'schnell' })}
                    >
                      <Trash2 size={13} />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative">
          <Input
            placeholder="Aufgaben suchen…"
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            className="h-8 pl-8 text-sm w-48"
          />
          <Filter size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
        </div>
        <div className="flex gap-1">
          {(['all', 'offen', 'erledigt'] as const).map(s => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                filterStatus === s ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
            >
              {s === 'all' ? 'Alle' : s === 'offen' ? 'Offen' : 'Erledigt'}
            </button>
          ))}
        </div>
        <div className="flex gap-1 flex-wrap">
          <button
            onClick={() => setFilterKategorie('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
              filterKategorie === 'all' ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
          >
            <Tag size={11} /> Alle
          </button>
          {kategorien.map(k => (
            <button
              key={k.record_id}
              onClick={() => setFilterKategorie(filterKategorie === k.record_id ? 'all' : k.record_id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                filterKategorie === k.record_id ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${FARBE_CONFIG[k.fields.kategorie_farbe?.key ?? ''] ?? 'bg-gray-400'}`} />
              {k.fields.kategorie_name}
            </button>
          ))}
        </div>
      </div>

      {/* Task list grouped by category */}
      {groupedByCategory.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center">
            <CheckSquare size={24} className="text-muted-foreground" />
          </div>
          <p className="text-sm text-muted-foreground">Keine Aufgaben gefunden.</p>
          <Button size="sm" onClick={() => { setEditAufgabe(null); setAufgabenDialogOpen(true); }}>
            <Plus size={14} className="mr-1.5" /> Neue Aufgabe
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByCategory.map(group => {
            const isCollapsed = collapsedCategories.has(group.id);
            const doneCount = group.tasks.filter(t => t.fields.aufgabe_erledigt).length;
            return (
              <div key={group.id} className="rounded-2xl border bg-card overflow-hidden">
                {/* Category header */}
                <button
                  onClick={() => toggleCategory(group.id)}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors text-left"
                >
                  <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${FARBE_CONFIG[group.farbe] ?? 'bg-gray-400'}`} />
                  <span className="font-semibold text-sm flex-1">{group.kategorieName}</span>
                  <span className="text-xs text-muted-foreground">{doneCount}/{group.tasks.length}</span>
                  {isCollapsed ? <ChevronRight size={15} className="text-muted-foreground" /> : <ChevronDown size={15} className="text-muted-foreground" />}
                </button>
                {!isCollapsed && (
                  <div className="divide-y divide-border">
                    {group.tasks.map(aufgabe => {
                      const prio = PRIORITY_CONFIG[aufgabe.fields.aufgabe_prioritaet?.key ?? ''];
                      const dueBadge = getDueBadge(aufgabe.fields.aufgabe_faelligkeitsdatum);
                      const isDone = !!aufgabe.fields.aufgabe_erledigt;
                      const isToggling = togglingIds.has(aufgabe.record_id);
                      return (
                        <div
                          key={aufgabe.record_id}
                          className={`flex items-start gap-3 px-4 py-3 group hover:bg-muted/20 transition-colors ${isDone ? 'opacity-60' : ''}`}
                        >
                          {/* Checkbox */}
                          <button
                            onClick={() => handleToggleErledigt(aufgabe)}
                            disabled={isToggling}
                            className={`mt-0.5 flex-shrink-0 transition-colors ${isToggling ? 'opacity-40' : 'hover:text-primary'}`}
                          >
                            {isDone
                              ? <CheckSquare size={18} className="text-primary" />
                              : <Square size={18} className="text-muted-foreground" />
                            }
                          </button>
                          {/* Content */}
                          <div
                            className="flex-1 min-w-0 cursor-pointer"
                            onClick={() => { setEditAufgabe(aufgabe); setAufgabenDialogOpen(true); }}
                          >
                            <p className={`text-sm font-medium ${isDone ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                              {aufgabe.fields.aufgabe_titel ?? '—'}
                            </p>
                            {aufgabe.fields.aufgabe_beschreibung && (
                              <p className="text-xs text-muted-foreground mt-0.5 truncate">{aufgabe.fields.aufgabe_beschreibung}</p>
                            )}
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              {prio && (
                                <span className={`flex items-center gap-1 text-xs font-medium ${prio.color}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${prio.dot}`} />
                                  {prio.label}
                                </span>
                              )}
                              {aufgabe.fields.aufgabe_faelligkeitsdatum && (
                                <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                                  <Clock size={10} />
                                  {formatDate(aufgabe.fields.aufgabe_faelligkeitsdatum)}
                                </span>
                              )}
                              {dueBadge && (
                                <span className={`text-xs px-1.5 py-0.5 rounded border font-medium ${dueBadge.cls}`}>
                                  {dueBadge.label}
                                </span>
                              )}
                            </div>
                          </div>
                          {/* Actions */}
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                            <Button
                              variant="ghost" size="icon"
                              className="h-7 w-7 text-destructive hover:bg-destructive/10"
                              onClick={() => setDeleteTarget({ id: aufgabe.record_id, type: 'aufgabe' })}
                            >
                              <Trash2 size={13} />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                    {/* Add task in category */}
                    <button
                      className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/20 transition-colors"
                      onClick={() => { setEditAufgabe(null); setAufgabenDialogOpen(true); }}
                    >
                      <Plus size={13} /> Aufgabe hinzufügen
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Dialogs */}
      <AufgabenDialog
        open={aufgabenDialogOpen}
        onClose={() => { setAufgabenDialogOpen(false); setEditAufgabe(null); }}
        onSubmit={async (fields) => {
          if (editAufgabe) {
            await LivingAppsService.updateAufgabenEntry(editAufgabe.record_id, fields);
          } else {
            await LivingAppsService.createAufgabenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editAufgabe?.fields}
        kategorienList={kategorien}
        enablePhotoScan={AI_PHOTO_SCAN['Aufgaben']}
      />

      <SchnelleAufgabenerfassungDialog
        open={schnellDialogOpen}
        onClose={() => setSchnellDialogOpen(false)}
        onSubmit={async (fields) => {
          await LivingAppsService.createSchnelleAufgabenerfassungEntry(fields);
          fetchAll();
        }}
        kategorienList={kategorien}
        enablePhotoScan={AI_PHOTO_SCAN['SchnelleAufgabenerfassung']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Eintrag löschen"
        description="Soll dieser Eintrag wirklich gelöscht werden?"
        onConfirm={handleDeleteConfirmed}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-2 rounded-full" />
      <Skeleton className="h-64 rounded-2xl" />
      <Skeleton className="h-48 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <AlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
