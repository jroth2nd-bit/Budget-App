import { forwardRef, useEffect, useImperativeHandle, useState, type FormEvent } from 'react';
import FormDialog from '../FormDialog';
import type { TrackerStorage } from '../TrackerHost';
import { localToday, useToday } from '../useToday';
import tracker from './tracker.js';
import { choreDueDay, choreDueStatus, daysSinceChore, lastChoreCompletion, sortedPrioritizedChores, type Chore, type ChoreCompletion } from './chores.js';
import { dateNumber } from './weight.js';
import './chores.css';

const KEY = 'mercy-ledger-v1';
const suggestions = ['Vacuum floors', 'Mop floors', 'Clean bathroom', 'Clean kitchen', 'Wash bedding', 'Do laundry', 'Dust surfaces', 'Take out trash', 'Clean refrigerator', 'Change air filter', 'Clean windows', 'Yard work'];
const errorText = (error: unknown) => error instanceof Error ? error.message : String(error);
const emptyChore = (title = ''): Chore => ({ id: crypto.randomUUID(), title, description: '', notes: '', dueDate: null, recurring: true, reminderDays: null, completions: [] });

function ChoreForm({ initial, isNew, error, onSave, onClose }: { initial: Chore; isNew: boolean; error: string; onSave: (chore: Chore) => boolean; onClose: () => void }) {
  const [chore, setChore] = useState(initial);
  const [lastDone, setLastDone] = useState('');
  const [reminderDays, setReminderDays] = useState(initial.reminderDays === null ? '' : String(initial.reminderDays));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const completions = isNew && chore.recurring && lastDone ? [{ id: crypto.randomUUID(), date: lastDone }] : chore.completions;
    if (onSave({ ...chore, reminderDays: chore.recurring ? Number(reminderDays) : null, completions })) onClose();
  };
  return <FormDialog title={isNew ? 'Add chore' : 'Edit chore'} onClose={onClose}>
    <form className="choreForm" onSubmit={submit}>
      {error && <p role="alert" className="choreError">{error}</p>}
      <label>Chore name<input required maxLength={200} value={chore.title} onChange={event => setChore({ ...chore, title: event.target.value })} /></label>
      <label>Description<textarea maxLength={4000} rows={2} value={chore.description} onChange={event => setChore({ ...chore, description: event.target.value })} /></label>
      <label>Notes<textarea maxLength={4000} rows={2} value={chore.notes} onChange={event => setChore({ ...chore, notes: event.target.value })} /></label>
      <div className="choreFormRow">
        <label>Due date (optional)<input type="date" value={chore.dueDate || ''} onChange={event => setChore({ ...chore, dueDate: event.target.value || null })} /></label>
        {isNew && <label className="choreRecurring"><input type="checkbox" checked={chore.recurring} onChange={event => setChore({ ...chore, recurring: event.target.checked })} /> Recurring chore</label>}
      </div>
      {chore.recurring && <label>Remind me after (days)<input type="number" required min={1} max={1000000} step={1} value={reminderDays} onChange={event => setReminderDays(event.target.value)} /></label>}
      {isNew && chore.recurring && <label>Last completed (optional)<input type="date" max={localToday()} value={lastDone} onChange={event => setLastDone(event.target.value)} /></label>}
      {chore.recurring && <p className="choreHint">Reminder starts from the last completion. Completing this chore clears its manual due date.</p>}
      <button className="primary" type="submit">Save chore</button>
    </form>
  </FormDialog>;
}

function CompletionRow({ entry, title, onSave, onDelete }: { entry: ChoreCompletion; title: string; onSave: (date: string) => boolean; onDelete: () => void }) {
  const [date, setDate] = useState(entry.date);
  return <form className="choreHistoryRow" onSubmit={event => { event.preventDefault(); onSave(date); }}>
    <label>Completed date for {title}<input type="date" required max={localToday()} value={date} onChange={event => setDate(event.target.value)} /></label>
    <button type="submit" disabled={date === entry.date}>Save date</button>
    <button type="button" className="danger" onClick={onDelete}>Delete entry</button>
  </form>;
}

export type ChoreTrackerHandle = { openAdd(): void };

const ChoreTracker = forwardRef<ChoreTrackerHandle, { storage: TrackerStorage; onActionReady: (ready: boolean) => void }>(function ChoreTracker({ storage, onActionReady }, ref) {
  const [snapshot, setSnapshot] = useState(() => {
    try {
      const raw = storage.getItem(KEY);
      return { raw, state: raw === null ? tracker.emptyState() : tracker.validateState(JSON.parse(raw)), error: '' };
    } catch (error) {
      return { raw: null, state: null, error: `Could not load chores: ${errorText(error)}` };
    }
  });
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<{ chore: Chore; isNew: boolean } | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  useEffect(() => { onActionReady(!!snapshot.state); return () => onActionReady(false); }, [snapshot.state, onActionReady]);
  useImperativeHandle(ref, () => ({ openAdd: () => { setError(''); setDraft({ chore: emptyChore(), isNew: true }); } }), []);

  const save = (chores: Chore[]) => {
    if (!snapshot.state) return false;
    try {
      if (storage.getItem(KEY) !== snapshot.raw) throw new Error('Tracker data changed in another tab. Reload before editing.');
      const state = tracker.validateState({ ...snapshot.state, chores });
      const raw = JSON.stringify(state);
      storage.setItem(KEY, raw);
      setSnapshot({ raw, state, error: '' });
      setError('');
      return true;
    } catch (failure) {
      setError(`Could not save your chores: ${errorText(failure)}`);
      return false;
    }
  };
  const chores = snapshot.state?.chores || [];
  const saveChore = (chore: Chore) => save(chores.some(item => item.id === chore.id) ? chores.map(item => item.id === chore.id ? chore : item) : [...chores, chore]);
  const today = useToday();
  const query = search.trim().toLocaleLowerCase();
  const matches = (chore: Chore) => [chore.title, chore.description, chore.notes].some(text => text.toLocaleLowerCase().includes(query));
  const active = chores.filter(chore => chore.recurring || chore.completions.length === 0);
  const completed = chores.filter(chore => !chore.recurring && chore.completions.length > 0);
  const visible = active.filter(chore => {
    const due = choreDueDay(chore);
    return matches(chore) && (filter === 'all' || (filter === 'due' && due !== null && due <= dateNumber(today)) || (filter === 'recurring' && chore.recurring) || (filter === 'once' && !chore.recurring));
  });
  const prioritized = sortedPrioritizedChores(visible);
  const unscheduled = visible.filter(chore => choreDueDay(chore) === null);
  const neverCompleted = unscheduled.filter(chore => lastChoreCompletion(chore) === null).sort((a, b) => a.title.localeCompare(b.title));
  const needsInterval = unscheduled.filter(chore => lastChoreCompletion(chore) !== null).sort((a, b) => a.title.localeCompare(b.title));

  const renderChore = (chore: Chore) => {
    const last = lastChoreCompletion(chore);
    const days = last && last <= today ? daysSinceChore(last, today) : null;
    const dueLabel = chore.dueDate ? (!chore.recurring && last ? 'Was due' : chore.dueDate < today ? 'Overdue' : chore.dueDate === today ? 'Due today' : 'Due') : null;
    const status = chore.recurring || !last ? choreDueStatus(chore, today) : null;
    return <li className={`choreItem${!chore.recurring && last ? ' choreDone' : ''}`} key={chore.id}>
      <div className="choreItemMain">
        <div className="choreItemHead">
          <h3>{!chore.recurring && last ? '✓ ' : ''}{chore.title}</h3>
          <span>{chore.recurring ? 'Recurring' : 'One-time'}</span>
        </div>
        <div className="choreMeta">
          {dueLabel && <span className={chore.dueDate! < today && (chore.recurring || !last) ? 'choreOverdue' : ''}>{dueLabel}: <time dateTime={chore.dueDate!}>{chore.dueDate}</time></span>}
          <span>{last ? <>Last completed: <time dateTime={last}>{last}</time>{days !== null && ` · ${days} ${days === 1 ? 'day' : 'days'} ago`}</> : 'Never completed'}</span>
          {status && <span className={choreDueDay(chore)! < dateNumber(today) ? 'choreOverdue' : ''}>{status}</span>}
          {chore.recurring && <span>{chore.reminderDays === null ? 'Set reminder interval' : `Every ${chore.reminderDays} ${chore.reminderDays === 1 ? 'day' : 'days'}`}</span>}
        </div>
        <div className="choreActions">
          {(chore.recurring || !last) && <button type="button" className="primary" onClick={() => saveChore({ ...chore, dueDate: chore.recurring ? null : chore.dueDate, completions: [...chore.completions, { id: crypto.randomUUID(), date: localToday() }] })} aria-label={`Mark ${chore.title} done`}>Mark done</button>}
          <button type="button" onClick={() => { setError(''); setDraft({ chore, isNew: false }); }} aria-label={`Edit ${chore.title}`}>Edit</button>
          <button type="button" className="danger" onClick={() => { if (window.confirm(`Delete "${chore.title}" and its completion history?`)) save(chores.filter(item => item.id !== chore.id)); }} aria-label={`Delete ${chore.title}`}>Delete</button>
        </div>
      </div>
      {chore.description && <p className="choreText">{chore.description}</p>}
      {chore.notes && <details className="choreDetails"><summary>Notes</summary><p className="choreText">{chore.notes}</p></details>}
      {chore.completions.length > 0 && <details className="choreDetails choreHistory">
        <summary>Completion history ({chore.completions.length})</summary>
        {[...chore.completions].sort((a, b) => b.date.localeCompare(a.date)).map(entry => <CompletionRow key={entry.id} entry={entry} title={chore.title}
          onSave={date => saveChore({ ...chore, completions: chore.completions.map(item => item.id === entry.id ? { ...item, date } : item) })}
          onDelete={() => { if (window.confirm(`Delete this completion for "${chore.title}"?${chore.recurring ? '' : ' This will reopen the chore.'}`)) saveChore({ ...chore, completions: chore.completions.filter(item => item.id !== entry.id) }); }} />)}
      </details>}
    </li>;
  };

  return <div className="chorePage">
    {snapshot.error && <p role="alert" className="choreError">{snapshot.error}</p>}
    {error && !draft && <p role="alert" className="choreError">{error}</p>}
    {snapshot.state && <>
      <section className="card chorePanel" aria-labelledby="chore-list-title">
        <div className="choreHeading"><h2 id="chore-list-title">Your chores</h2><span>{active.length} active</span></div>
        <p className="choreHint">Ordered by the earliest reminder or manual due date. Reminders appear in the app.</p>
        <div className="choreFilters">
          <label>Search chores<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, description or notes" /></label>
          <label>Show<select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">All active chores</option><option value="due">Due or overdue</option><option value="recurring">Recurring</option><option value="once">One-time</option></select></label>
        </div>
        {!visible.length && <p className="choreEmpty">{active.length ? 'No chores match these filters.' : 'No active chores yet. Add one or choose a suggestion.'}</p>}
        {prioritized.length > 0 && <ul className="choreList">{prioritized.map(renderChore)}</ul>}
        {needsInterval.length > 0 && <section className="chorePending" aria-label="Set reminder interval"><h3>Set reminder interval</h3><p className="choreHint">Edit these chores to set their reminder intervals.</p><ul className="choreList">{needsInterval.map(renderChore)}</ul></section>}
        {neverCompleted.length > 0 && <section className="chorePending" aria-label="Needs first completion"><h3>Needs first completion</h3><p className="choreHint">These chores have no manual due date or recorded completion.</p><ul className="choreList">{neverCompleted.map(renderChore)}</ul></section>}
        <details className="choreCompleted"><summary>Completed one-time chores ({completed.length})</summary>
          {completed.filter(matches).length ? <ul className="choreList">{completed.filter(matches).map(renderChore)}</ul> : <p className="choreEmpty">{completed.length ? 'No completed chores match your search.' : 'No completed one-time chores yet.'}</p>}
        </details>
      </section>
      <section className="card chorePanel" aria-labelledby="chore-suggestions-title">
        <h2 id="chore-suggestions-title">Chore suggestions</h2>
        <p className="choreHint">Choose a suggestion to customize it before adding it to your list.</p>
        <div className="choreSuggestions">{suggestions.map(title => <button key={title} type="button" onClick={() => { setError(''); setDraft({ chore: emptyChore(title), isNew: true }); }}>+ {title}</button>)}</div>
      </section>
    </>}
    {draft && <ChoreForm key={draft.chore.id} initial={draft.chore} isNew={draft.isNew} error={error} onSave={saveChore} onClose={() => { setDraft(null); setError(''); }} />}
  </div>;
});

export default ChoreTracker;
