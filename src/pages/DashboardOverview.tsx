import { useDashboardData } from '@/hooks/useDashboardData';
import type { Nachricht } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { NachrichtDialog } from '@/components/dialogs/NachrichtDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { StatCard } from '@/components/StatCard';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconMessageCircle,
  IconEye, IconEyeOff, IconCalendar,
} from '@tabler/icons-react';

const APPGROUP_ID = '6a0460aa5d38277f0187ccd8';
const REPAIR_ENDPOINT = '/claude/build/repair';

export default function DashboardOverview() {
  const { nachricht, loading, error, fetchAll } = useDashboardData();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Nachricht | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Nachricht | null>(null);
  const [filter, setFilter] = useState<'alle' | 'veroeffentlicht' | 'entwurf'>('alle');

  const filtered = useMemo(() => {
    const sorted = [...nachricht].sort((a, b) => {
      const da = a.fields.datum ?? a.createdat ?? '';
      const db = b.fields.datum ?? b.createdat ?? '';
      return db.localeCompare(da);
    });
    if (filter === 'veroeffentlicht') return sorted.filter(n => n.fields.veroeffentlichen);
    if (filter === 'entwurf') return sorted.filter(n => !n.fields.veroeffentlichen);
    return sorted;
  }, [nachricht, filter]);

  const veroeffentlichtCount = useMemo(() => nachricht.filter(n => n.fields.veroeffentlichen).length, [nachricht]);
  const entwurfCount = useMemo(() => nachricht.filter(n => !n.fields.veroeffentlichen).length, [nachricht]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  async function handleDelete() {
    if (!deleteTarget) return;
    await LivingAppsService.deleteNachrichtEntry(deleteTarget.record_id);
    fetchAll();
    setDeleteTarget(null);
  }

  async function togglePublish(record: Nachricht) {
    await LivingAppsService.updateNachrichtEntry(record.record_id, {
      veroeffentlichen: !record.fields.veroeffentlichen,
    });
    fetchAll();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Nachrichten</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Schwarzes Brett — verwalte und veröffentliche Mitteilungen</p>
        </div>
        <Button onClick={() => { setEditRecord(null); setDialogOpen(true); }} className="shrink-0 gap-2">
          <IconPlus size={16} className="shrink-0" />
          <span>Neue Nachricht</span>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard
          title="Nachrichten gesamt"
          value={String(nachricht.length)}
          description="Alle Einträge"
          icon={<IconMessageCircle size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Veröffentlicht"
          value={String(veroeffentlichtCount)}
          description="Aktiv sichtbar"
          icon={<IconEye size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Entwürfe"
          value={String(entwurfCount)}
          description="Noch nicht veröffentlicht"
          icon={<IconEyeOff size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 flex-wrap">
        {([
          { key: 'alle', label: 'Alle', count: nachricht.length },
          { key: 'veroeffentlicht', label: 'Veröffentlicht', count: veroeffentlichtCount },
          { key: 'entwurf', label: 'Entwürfe', count: entwurfCount },
        ] as const).map(tab => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors flex items-center gap-2 ${
              filter === tab.key
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
          >
            {tab.label}
            <span className={`text-xs rounded-full px-1.5 py-0.5 ${filter === tab.key ? 'bg-white/20' : 'bg-background'}`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Feed */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 rounded-2xl border border-dashed border-border bg-muted/20">
            <IconMessageCircle size={48} className="text-muted-foreground" stroke={1.5} />
            <p className="text-muted-foreground text-sm font-medium">Keine Nachrichten vorhanden</p>
            <Button variant="outline" size="sm" onClick={() => { setEditRecord(null); setDialogOpen(true); }}>
              <IconPlus size={14} className="mr-1 shrink-0" /> Erste Nachricht erstellen
            </Button>
          </div>
        ) : (
          filtered.map(record => (
            <div
              key={record.record_id}
              className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden"
            >
              <div className="flex items-start gap-4 p-4 sm:p-5">
                {/* Status indicator */}
                <div className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${record.fields.veroeffentlichen ? 'bg-green-500' : 'bg-amber-400'}`} />

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <Badge
                      variant={record.fields.veroeffentlichen ? 'default' : 'secondary'}
                      className={`text-xs shrink-0 ${record.fields.veroeffentlichen ? 'bg-green-500/15 text-green-700 border-green-500/20 hover:bg-green-500/20' : 'bg-amber-400/15 text-amber-700 border-amber-400/20 hover:bg-amber-400/20'}`}
                    >
                      {record.fields.veroeffentlichen ? 'Veröffentlicht' : 'Entwurf'}
                    </Badge>
                    {record.fields.datum && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                        <IconCalendar size={12} className="shrink-0" />
                        {formatDate(record.fields.datum)}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-foreground whitespace-pre-wrap line-clamp-4 min-w-0">
                    {record.fields.nachricht_text || <span className="text-muted-foreground italic">Kein Text</span>}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    title={record.fields.veroeffentlichen ? 'Als Entwurf markieren' : 'Veröffentlichen'}
                    onClick={() => togglePublish(record)}
                    className="h-8 w-8"
                  >
                    {record.fields.veroeffentlichen
                      ? <IconEyeOff size={15} className="text-muted-foreground" />
                      : <IconEye size={15} className="text-green-600" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Bearbeiten"
                    onClick={() => { setEditRecord(record); setDialogOpen(true); }}
                    className="h-8 w-8"
                  >
                    <IconPencil size={15} className="text-muted-foreground" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Löschen"
                    onClick={() => setDeleteTarget(record)}
                    className="h-8 w-8"
                  >
                    <IconTrash size={15} className="text-destructive" />
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Dialogs */}
      <NachrichtDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditRecord(null); }}
        onSubmit={async (fields) => {
          if (editRecord) {
            await LivingAppsService.updateNachrichtEntry(editRecord.record_id, fields);
          } else {
            await LivingAppsService.createNachrichtEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editRecord?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Nachricht']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Nachricht']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Nachricht löschen"
        description="Soll diese Nachricht wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden."
        onConfirm={handleDelete}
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
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-10 w-64 rounded-full" />
      <div className="space-y-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          if (content.startsWith('[DONE]')) { setRepairDone(true); setRepairing(false); }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) setRepairFailed(true);
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" /> Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
