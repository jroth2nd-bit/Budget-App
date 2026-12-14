import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import FormDialog from '../FormDialog';
import type { TrackerStorage } from '../TrackerHost';
import tracker from './tracker.js';
import type { TrackerState } from './tracker.js';
import type { BeltTheme } from './bjjTypes';
import { BJJ_LOCAL_KEY, initialBjjData, parseBjjBackup, positions, reviewQueue, techniqueTypes, today, validVideoUrl, type BjjData, type BjjMove } from './bjjLocal';
import './bjjLocal.css';

export type BjjTrackerHandle = { openAdd(): void };
const KEY = 'mercy-ledger-v1';
const titleCase = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const emptyMove = (): BjjMove => ({
  id: crypto.randomUUID(), name: '', position: '', type: 'Movement / Drill', notes: '', links: [],
  blackLotus: false, lastReviewed: '', source: '',
});
const duplicateKey = (name: string) => name.toLocaleLowerCase().replace(/\s*\([^)]*\)/g, '').trim().replace(/\s+/g, ' ');

const BjjTracker = forwardRef<BjjTrackerHandle, { storage: TrackerStorage; onBeltChange: (belt: BeltTheme) => void; onActionReady: (ready: boolean) => void }>(
  function BjjTracker({ storage, onBeltChange, onActionReady }, ref) {
    const readSnapshot = (): { raw: string | null; state: TrackerState | null; error: string } => {
      try {
        const raw = storage.getItem(KEY);
        return { raw, state: raw === null ? tracker.emptyState() : tracker.validateState(JSON.parse(raw)), error: '' };
      } catch (failure) {
        return { raw: null, state: null, error: `Could not load BJJ data: ${failure instanceof Error ? failure.message : String(failure)}` };
      }
    };
    const [snapshot, setSnapshot] = useState(readSnapshot);
    const data = snapshot.state ? snapshot.state.bjjLibrary || initialBjjData() : null;
    const [error, setError] = useState('');
    const [editing, setEditing] = useState<BjjMove | null>(null);
    const [isNew, setIsNew] = useState(false);
    const [editingRank, setEditingRank] = useState(false);
    const [rank, setRank] = useState<{ belt: BeltTheme; stripes: number; promotionDate: string }>({ belt: 'white', stripes: 0, promotionDate: '' });
    const [position, setPosition] = useState('all');
    const [type, setType] = useState('all');
    const [blackLotus, setBlackLotus] = useState(false);
    const [search, setSearch] = useState('');
    const [queue, setQueue] = useState<string[] | null>(null);
    const [sessionTotal, setSessionTotal] = useState(0);
    const importRef = useRef<HTMLInputElement>(null);
    const formSnapshot = useRef<string | null>(null);

    useEffect(() => {
      const refresh = () => setSnapshot(readSnapshot());
      window.addEventListener('storage', refresh);
      return () => window.removeEventListener('storage', refresh);
    }, [storage]);
    useEffect(() => { if (data) onBeltChange(data.belt); }, [data?.belt, onBeltChange]);
    useEffect(() => { onActionReady(!!data); return () => onActionReady(false); }, [!!data, onActionReady]);
    useImperativeHandle(ref, () => ({ openAdd() { formSnapshot.current = snapshot.raw; setError(''); setIsNew(true); setEditing(emptyMove()); } }), [snapshot.raw]);

    const save = (next: BjjData, expected = snapshot.raw) => {
      try {
        if (!snapshot.state) throw new Error('Tracker data is unavailable.');
        if (storage.getItem(KEY) !== expected) throw new Error('Tracker data changed in another tab. Reload before saving.');
        const state = tracker.validateState({ ...snapshot.state, bjjLibrary: next });
        const raw = JSON.stringify(state);
        storage.setItem(KEY, raw);
        setSnapshot({ raw, state, error: '' });
        setError('');
        return true;
      } catch (failure) {
        setError(`Could not save BJJ data: ${failure instanceof Error ? failure.message : String(failure)}`);
        return false;
      }
    };
    const closeEditor = () => { setEditing(null); setError(''); };
    const submitMove = (event: FormEvent) => {
      event.preventDefault();
      if (!data || !editing) return;
      const move = { ...editing, name: editing.name.trim(), notes: editing.notes.trim(),
        links: editing.links.map(link => ({ label: link.label.trim(), url: link.url.trim() })) };
      if (!move.name) { setError('Enter a move name.'); return; }
      if (move.links.some(link => !validVideoUrl(link.url))) { setError('Each video link must be a valid HTTP or HTTPS URL.'); return; }
      const moves = isNew ? [...data.moves, move] : data.moves.map(item => item.id === move.id ? move : item);
      if (save({ ...data, moves }, formSnapshot.current)) closeEditor();
    };
    const deleteMove = (move: BjjMove) => {
      if (!data || !window.confirm(`Delete "${move.name}"? This removes only this entry and its review date.`)) return;
      if (save({ ...data, moves: data.moves.filter(item => item.id !== move.id) }, formSnapshot.current)) {
        setQueue(current => current ? current.filter(id => id !== move.id) : current);
        setEditing(null);
      }
    };
    const edit = (move: BjjMove) => { formSnapshot.current = snapshot.raw; setError(''); setIsNew(false); setEditing({ ...move, links: move.links.map(link => ({ ...link })) }); };
    const exportData = () => {
      if (!data) return;
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url; link.download = 'bjj-backup.json'; link.click(); URL.revokeObjectURL(url);
    };
    const importData = async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      try {
        const restored = parseBjjBackup(await file.text());
        if (!window.confirm('Replace the current BJJ library and rank with this backup? Export your current data first if needed.')) return;
        if (save(restored)) setQueue(null);
      } catch (failure) {
        setError(`Could not import BJJ backup: ${failure instanceof Error ? failure.message : String(failure)}. Current data was not replaced.`);
      }
    };
    const importPreview = () => {
      try {
        const preview = localStorage.getItem(BJJ_LOCAL_KEY);
        if (preview === null) throw new Error('No browser preview was found.');
        const restored = parseBjjBackup(preview);
        if (!window.confirm('Replace the current BJJ library and rank with this browser’s saved preview? Export your current data first if needed.')) return;
        if (save(restored)) setQueue(null);
      } catch (failure) {
        setError(`Could not import the browser preview: ${failure instanceof Error ? failure.message : String(failure)}`);
      }
    };
    if (!data) return <div className="bjjLocal"><p role="alert">{snapshot.error}</p></div>;

    const matches = data.moves.filter(move =>
      (position === 'all' || (position === 'unassigned' ? !move.position : move.position === position)) &&
      (type === 'all' || move.type === type) && (!blackLotus || move.blackLotus));
    const visible = matches.filter(move => `${move.name} ${move.notes} ${move.source}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
    const names = new Map<string, number>();
    data.moves.forEach(move => names.set(duplicateKey(move.name), (names.get(duplicateKey(move.name)) || 0) + 1));
    const active = queue?.length ? data.moves.find(move => move.id === queue[0]) : undefined;
    const advance = (reviewed: boolean) => {
      if (!queue || !active) return;
      if (reviewed && !save({ ...data, moves: data.moves.map(move => move.id === active.id ? { ...move, lastReviewed: today() } : move) })) return;
      setQueue(queue.slice(1));
    };
    const startReview = () => {
      const ids = reviewQueue(matches).map(move => move.id);
      setSessionTotal(ids.length);
      setQueue(ids);
    };
    const sortedPositions = [...positions, ''];

    return <div className="bjjLocal">
      {error && !editing && !editingRank && <p className="bjjError" role="alert">{error}</p>}
      <section className="card bjjRank" aria-labelledby="bjj-rank-heading">
        <div><p className="bjjEyebrow">YOUR RANK</p><h2 id="bjj-rank-heading">{titleCase(data.belt)} belt · {data.stripes} {data.stripes === 1 ? 'stripe' : 'stripes'}</h2>
          <p>Promotion date: {data.promotionDate || 'Not set'}</p></div>
        <div className={`bjjBelt bjjBelt-${data.belt}`} role="img" aria-label={`${titleCase(data.belt)} belt with ${data.stripes} stripes`}>
          <span className="bjjBeltBar">{Array.from({ length: data.stripes }, (_, index) => <i key={index} />)}</span>
        </div>
        <button type="button" onClick={() => { formSnapshot.current = snapshot.raw; setRank({ belt: data.belt, stripes: data.stripes, promotionDate: data.promotionDate }); setError(''); setEditingRank(true); }}>Edit rank</button>
      </section>

      <section className="card bjjReview" aria-labelledby="bjj-review-heading">
        <div className="bjjSectionHead"><div><p className="bjjEyebrow">PRACTICE</p><h2 id="bjj-review-heading">Review moves</h2></div>
          {queue !== null ? <button type="button" onClick={() => setQueue(null)}>End session</button> : <button className="primary" type="button" onClick={startReview}>Start review</button>}
        </div>
        <p>Choose filters below, then review matching moves. Never-reviewed moves come first; skipped moves return next session.</p>
        {queue !== null && <div className="bjjReviewCard" aria-live="polite">
          {active ? <>
            <p>{queue.length} of {sessionTotal} remaining</p>
            <h3>{active.name}</h3>
            <p>{active.position || 'Unassigned'} · {active.type}{active.blackLotus ? ' · Black Lotus' : ''}</p>
            {active.source && <p className="bjjSource">{active.source}</p>}
            <p>Last reviewed: {active.lastReviewed || 'Never'}</p>
            {active.notes && <p className="bjjNotes">{active.notes}</p>}
            {active.links.length > 0 && <ul className="bjjLinks">{active.links.map((link, index) => <li key={`${link.url}-${index}`}><a href={link.url} target="_blank" rel="noreferrer" aria-label={`Watch video${link.label ? `: ${link.label}` : ''} (opens in a new tab)`}>Watch video{link.label && `: ${link.label}`}</a></li>)}</ul>}
            <div className="bjjActions"><button type="button" className="primary" onClick={() => advance(true)}>Reviewed</button><button type="button" onClick={() => advance(false)}>Not reviewed</button><button type="button" onClick={() => edit(active)}>Edit move</button></div>
          </> : <p>{sessionTotal ? 'Review complete. You have finished this filtered session.' : 'No moves match these filters.'}</p>}
        </div>}
      </section>

      <section className="card bjjLibrary" aria-labelledby="bjj-library-heading">
        <div className="bjjSectionHead"><div><p className="bjjEyebrow">YOUR TRAINING</p><h2 id="bjj-library-heading">Move library</h2></div>
          <div className="bjjActions"><button type="button" onClick={exportData}>Export BJJ backup</button><button type="button" onClick={() => importRef.current?.click()}>Import BJJ backup</button><button type="button" onClick={importPreview}>Import browser preview</button><input ref={importRef} hidden type="file" accept=".json,application/json" onChange={event => void importData(event)} /><button type="button" onClick={() => { formSnapshot.current = snapshot.raw; setIsNew(true); setEditing(emptyMove()); setError(''); }}>Add move</button></div>
        </div>
        <fieldset className="bjjFilters" disabled={queue !== null}>
          <legend>Library and review filters</legend>
          <label>Position<select value={position} onChange={event => setPosition(event.target.value)}><option value="all">All positions</option><option value="unassigned">Unassigned</option>{positions.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Technique type<select value={type} onChange={event => setType(event.target.value)}><option value="all">All types</option>{techniqueTypes.map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="bjjCheckbox"><input type="checkbox" checked={blackLotus} onChange={event => setBlackLotus(event.target.checked)} /> Black Lotus only</label>
        </fieldset>
        {queue !== null && <p>End the review session to change its filters.</p>}
        <label className="bjjSearch">Search library<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search moves or notes" /></label>
        <p>{visible.length} {visible.length === 1 ? 'move' : 'moves'} shown. Search affects the library only.</p>
        {sortedPositions.map(group => {
          const moves = visible.filter(move => move.position === group);
          if (!moves.length) return null;
          return <details className="bjjGroup" key={group || 'unassigned'} open={position !== 'all' || !!search}>
            <summary>{group || 'Unassigned'} <span>{moves.length}</span></summary>
            <ul>{moves.map(move => <li key={move.id}>
              <button type="button" className="bjjMoveButton" onClick={() => edit(move)}>
                <span><strong>{move.name}</strong> {(names.get(duplicateKey(move.name)) || 0) > 1 && <small className="bjjBadge">Possible duplicate</small>} {move.blackLotus && <small className="bjjBadge">Black Lotus</small>}
                  {move.source && <small className="bjjSource">{move.source}</small>}</span>
                <span>{move.type}<small>Last reviewed: {move.lastReviewed || 'Never'}</small></span>
              </button>
            </li>)}</ul>
          </details>;
        })}
      </section>

      {editingRank && <FormDialog title="Edit rank" onClose={() => { setEditingRank(false); setError(''); }}>
        <form className="bjjForm" onSubmit={event => { event.preventDefault(); if (save({ ...data, ...rank }, formSnapshot.current)) setEditingRank(false); }}>
          <label>Belt<select value={rank.belt} onChange={event => setRank({ ...rank, belt: event.target.value as BeltTheme })}>{['white', 'blue', 'purple', 'brown', 'black'].map(belt => <option value={belt} key={belt}>{titleCase(belt)}</option>)}</select></label>
          <label>Stripes<select value={rank.stripes} onChange={event => setRank({ ...rank, stripes: Number(event.target.value) })}>{[0, 1, 2, 3, 4].map(count => <option key={count}>{count}</option>)}</select></label>
          <label>Promotion date<input type="date" value={rank.promotionDate} onChange={event => setRank({ ...rank, promotionDate: event.target.value })} /></label>
          {error && <p className="bjjError" role="alert">{error}</p>}
          <button type="submit" className="primary">Save rank</button>
        </form>
      </FormDialog>}

      {editing && <FormDialog title={isNew ? 'Add move' : 'Edit move'} onClose={closeEditor}>
        <form className="bjjForm" onSubmit={submitMove}>
          <label>Move name<input required maxLength={200} value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })} /></label>
          <label>Starting position<select value={editing.position} onChange={event => setEditing({ ...editing, position: event.target.value })}><option value="">Unassigned</option>{positions.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Technique type<select value={editing.type} onChange={event => setEditing({ ...editing, type: event.target.value })}>{techniqueTypes.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Notes<textarea rows={4} value={editing.notes} onChange={event => setEditing({ ...editing, notes: event.target.value })} /></label>
          <fieldset className="bjjVideoFields"><legend>Video links</legend>
            {editing.links.map((link, index) => <div className="bjjVideoRow" key={index}>
              <label>Link label<input value={link.label} onChange={event => setEditing({ ...editing, links: editing.links.map((item, i) => i === index ? { ...item, label: event.target.value } : item) })} /></label>
              <label>Video URL<input type="url" required value={link.url} onChange={event => setEditing({ ...editing, links: editing.links.map((item, i) => i === index ? { ...item, url: event.target.value } : item) })} /></label>
              <button type="button" onClick={() => setEditing({ ...editing, links: editing.links.filter((_, i) => i !== index) })}>Remove link</button>
            </div>)}
            <button type="button" onClick={() => setEditing({ ...editing, links: [...editing.links, { label: '', url: '' }] })}>Add video link</button>
          </fieldset>
          <label>Last reviewed<input type="date" max={today()} value={editing.lastReviewed} onChange={event => setEditing({ ...editing, lastReviewed: event.target.value })} /></label>
          <label className="bjjCheckbox"><input type="checkbox" checked={editing.blackLotus} onChange={event => setEditing({ ...editing, blackLotus: event.target.checked })} /> Black Lotus</label>
          {editing.source && <p className="bjjSource">Curriculum section: {editing.source}</p>}
          {error && <p className="bjjError" role="alert">{error}</p>}
          <div className="bjjActions"><button type="submit" className="primary">Save move</button>{!isNew && <button type="button" onClick={() => deleteMove(editing)}>Delete move</button>}</div>
        </form>
      </FormDialog>}
    </div>;
  },
);
export default BjjTracker;
