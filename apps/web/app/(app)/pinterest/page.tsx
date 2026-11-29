'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { StudioShell, useStudio } from '../../../components/studio/studio-shell';
import { useI18n } from '../../../lib/i18n/provider';
import { studioApi } from '../../../lib/api/studios';
import { Button, Input, Select, Spinner } from '@voxera/ui';

function PinterestBody() {
  const { t } = useI18n();
  const { accountId } = useStudio();
  const [tab, setTab] = React.useState<'pins' | 'boards' | 'analytics'>('pins');
  const [pins, setPins] = React.useState<any[]>([]);
  const [boards, setBoards] = React.useState<any[]>([]);
  const [selected, setSelected] = React.useState<any>(null);
  const [editingBoard, setEditingBoard] = React.useState<any>(null);
  const [boardForm, setBoardForm] = React.useState({ name: '', description: '', privacy: 'PUBLIC' });
  const [analytics, setAnalytics] = React.useState<any>(null);
  const [range, setRange] = React.useState(() => {
    const end = new Date().toISOString().slice(0, 10);
    const start = new Date(Date.now() - 28 * 86400000).toISOString().slice(0, 10);
    return { startDate: start, endDate: end, pinId: '' };
  });
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pinData, boardData] = await Promise.all([
        studioApi.list('pinterest', accountId, 'pins'),
        studioApi.list('pinterest', accountId, 'boards'),
      ]);
      setPins(pinData.items || []);
      setBoards(boardData.boards || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(['pins', 'boards', 'analytics'] as const).map((name) => (
          <Button key={name} size="sm" variant={tab === name ? 'primary' : 'outline'} onClick={() => setTab(name)}>
            {name}
          </Button>
        ))}
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {loading ? <Spinner /> : null}
      {tab === 'pins' ? (
        <div className="space-y-3">
          {pins.map((pin) => (
            <article key={pin.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <p className="font-medium">{pin.title || 'Untitled pin'}</p>
              <p className="text-sm text-slate-500"><T k={pin.description} /></p>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setSelected(pin)}>
                  <T k="common.edit" />
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => studioApi.remove('pinterest', accountId, `pins/${pin.id}`).then(load).catch((err: Error) => setError(err.message))}
                >
                  <T k="common.delete" />
                </Button>
              </div>
            </article>
          ))}
          {selected ? (
            <div className="grid gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <Input label={t('ui.advocacy.title')} value={selected.title} onChange={(event) => setSelected({ ...selected, title: event.target.value })} />
              <Input label={t('ui.pinterest.description')} value={selected.description} onChange={(event) => setSelected({ ...selected, description: event.target.value })} />
              <Input label={t('ui.pinterest.link')} value={selected.link} onChange={(event) => setSelected({ ...selected, link: event.target.value })} />
              <Select
                label={t('ui.pinterest.board')}
                value={selected.boardId}
                options={boards.map((board) => ({ value: board.id, label: board.name }))}
                onChange={(event) => setSelected({ ...selected, boardId: event.target.value })}
              />
              <Button
                onClick={() =>
                  studioApi
                    .patch('pinterest', accountId, `pins/${selected.id}`, {
                      title: selected.title,
                      description: selected.description,
                      link: selected.link,
                      boardId: selected.boardId,
                    })
                    .then(load)
                    .catch((err: Error) => setError(err.message))
                }
              >
                <T k="ui.pinterest.savePin" />
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
      {tab === 'boards' ? (
        <div className="space-y-3">
          {boards.map((board) => (
            <div key={board.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-800">
              <span>
                {board.name} · {board.privacy} · {board.pinCount} pins
              </span>
              <span className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setEditingBoard(board)}>
                  <T k="common.edit" />
                </Button>
                <Button size="sm" variant="danger" onClick={() => studioApi.remove('pinterest', accountId, `boards/${board.id}`).then(load)}>
                  <T k="common.delete" />
                </Button>
              </span>
            </div>
          ))}
          {editingBoard ? (
            <div className="grid gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
              <Input label={t('ui.pinterest.renameBoard')} value={editingBoard.name} onChange={(event) => setEditingBoard({ ...editingBoard, name: event.target.value })} />
              <Input label={t('ui.pinterest.description')} value={editingBoard.description || ''} onChange={(event) => setEditingBoard({ ...editingBoard, description: event.target.value })} />
              <Select
                label={t('ui.pinterest.privacy')}
                value={editingBoard.privacy}
                options={[
                  { value: 'PUBLIC', label: 'Public' },
                  { value: 'PROTECTED', label: 'Protected' },
                  { value: 'SECRET', label: 'Secret' },
                ]}
                onChange={(event) => setEditingBoard({ ...editingBoard, privacy: event.target.value })}
              />
              <Button
                onClick={() =>
                  studioApi
                    .patch('pinterest', accountId, `boards/${editingBoard.id}`, {
                      name: editingBoard.name,
                      description: editingBoard.description,
                      privacy: editingBoard.privacy,
                    })
                    .then(() => {
                      setEditingBoard(null);
                      return load();
                    })
                    .catch((err: Error) => setError(err.message))
                }
              >
                <T k="ui.pinterest.saveBoard" />
              </Button>
            </div>
          ) : null}
          <Input label={t('ui.pinterest.newBoard')} value={boardForm.name} onChange={(event) => setBoardForm({ ...boardForm, name: event.target.value })} />
          <Input label={t('ui.pinterest.description')} value={boardForm.description} onChange={(event) => setBoardForm({ ...boardForm, description: event.target.value })} />
          <Select
            label={t('ui.pinterest.privacy')}
            value={boardForm.privacy}
            options={[
              { value: 'PUBLIC', label: 'Public' },
              { value: 'PROTECTED', label: 'Protected' },
              { value: 'SECRET', label: 'Secret' },
            ]}
            onChange={(event) => setBoardForm({ ...boardForm, privacy: event.target.value })}
          />
          <Button
            disabled={!boardForm.name.trim()}
            onClick={() => studioApi.post('pinterest', accountId, 'boards', boardForm).then(load).catch((err: Error) => setError(err.message))}
          >
            <T k="ui.pinterest.createBoard" />
          </Button>
        </div>
      ) : null}
      {tab === 'analytics' ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Input label={t('video.start')} type="date" value={range.startDate} onChange={(event) => setRange({ ...range, startDate: event.target.value })} />
            <Input label={t('bot.type.end')} type="date" value={range.endDate} onChange={(event) => setRange({ ...range, endDate: event.target.value })} />
            <Select
              label={t('ui.pinterest.pin')}
              value={range.pinId}
              options={[{ value: '', label: 'All pins' }, ...pins.map((pin) => ({ value: pin.id, label: pin.title || pin.id }))]}
              onChange={(event) => setRange({ ...range, pinId: event.target.value })}
            />
          </div>
          <Button
            onClick={() =>
              studioApi
                .analytics('pinterest', accountId, {
                  refresh: '1',
                  startDate: range.startDate,
                  endDate: range.endDate,
                  pinId: range.pinId || undefined,
                })
                .then(setAnalytics)
                .catch((err: Error) => setError(err.message))
            }
          >
            <T k="ui.pinterest.loadAnalytics" />
          </Button>
          <pre className="overflow-x-auto rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-900">
            {analytics ? JSON.stringify(analytics, null, 2) : 'Analytics load for the last 28 days.'}
          </pre>
        </div>
      ) : null}
    </div>
  );
}

export default function PinterestStudioPage() {
  const { t } = useI18n();
  return (
    <StudioShell
      provider="pinterest"
      providers={['pinterest']}
      title={t('studios.pinterestTitle')}
      description={t('studios.pinterestDescription')}
      storageKey="voxera.pinterest.account"
    >
      <PinterestBody />
    </StudioShell>
  );
}
