import { useState, type FormEvent } from 'react';
import FormDialog from '../FormDialog';
import { validDate } from './weight.js';
import type { Book, ReadingData, ReadingEntry } from './books.js';

function localDateKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
}

type Draft = { id: string; date: string; minutes: string; bookId: string };

export default function ReadingTracker({ reading, books, save, error, clearError }: {
  reading: ReadingData;
  books: Book[];
  save: (reading: ReadingData) => boolean;
  error: string;
  clearError: () => void;
}) {
  const today = localDateKey();
  const [goal, setGoal] = useState(reading.dailyGoal === null ? '' : String(reading.dailyGoal));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [formError, setFormError] = useState('');
  const days = new Map<string, ReadingEntry[]>();
  for (const entry of reading.entries) days.set(entry.date, [...(days.get(entry.date) || []), entry]);
  const todayMinutes = (days.get(today) || []).reduce((total, entry) => total + entry.minutes, 0);

  const openEntry = (entry?: ReadingEntry) => {
    clearError();
    setFormError('');
    setDraft(entry ? { ...entry, minutes: String(entry.minutes), bookId: entry.bookId || '' } : { id: crypto.randomUUID(), date: localDateKey(), minutes: '', bookId: '' });
  };
  const saveEntry = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft) return;
    const minutes = Number(draft.minutes);
    if (!validDate(draft.date) || draft.date > localDateKey()) { setFormError('Choose today or an earlier date.'); return; }
    if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > 1440) { setFormError('Enter between 1 and 1440 whole minutes.'); return; }
    const entry: ReadingEntry = { id: draft.id, date: draft.date, minutes, bookId: draft.bookId || null };
    const existing = reading.entries.some(item => item.id === entry.id);
    const entries = existing ? reading.entries.map(item => item.id === entry.id ? entry : item) : [...reading.entries, entry];
    if (save({ ...reading, entries })) { setDraft(null); setFormError(''); }
  };
  const saveGoal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const minutes = Number(goal);
    if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > 1440) { setFormError('Enter a daily goal between 1 and 1440 whole minutes.'); return; }
    if (save({ ...reading, dailyGoal: minutes })) setFormError('');
  };
  const removeEntry = (entry: ReadingEntry) => {
    if (!window.confirm(`Delete the ${entry.minutes}-minute reading log for ${formatDate(entry.date)}?`)) return;
    save({ ...reading, entries: reading.entries.filter(item => item.id !== entry.id) });
  };

  return <section className="card readingTracker" aria-labelledby="reading-title">
    <div className="readingHead"><div><p className="readingKicker">YOUR READING</p><h2 id="reading-title">Reading tracker</h2></div><button className="primary" type="button" onClick={() => openEntry()}>Log reading</button></div>
    <div className="readingSummary">
      <div className="readingMetric"><span>Days read</span><strong>{days.size}</strong><small>All time · any reading counts</small></div>
      <div className="readingMetric"><span>Today</span><strong>{todayMinutes} min{reading.dailyGoal !== null ? ` / ${reading.dailyGoal} min` : ''}</strong><small>{reading.dailyGoal === null ? 'Set a daily target' : todayMinutes >= reading.dailyGoal ? 'Daily target reached' : `${reading.dailyGoal - todayMinutes} min to target`}</small>
        {reading.dailyGoal !== null && <div className="readingProgress" role="progressbar" aria-label="Today's reading target" aria-valuemin={0} aria-valuemax={reading.dailyGoal} aria-valuenow={Math.min(todayMinutes, reading.dailyGoal)} aria-valuetext={`${todayMinutes} of ${reading.dailyGoal} minutes`}><span style={{ width: `${Math.min(100, todayMinutes / reading.dailyGoal * 100)}%` }} /></div>}
      </div>
      <form className="readingGoal" onSubmit={saveGoal}>
        <label>Daily target (minutes)<input type="number" min="1" max="1440" step="1" required value={goal} onChange={event => setGoal(event.target.value)} /></label>
        <button type="submit">Save target</button>
        {reading.dailyGoal !== null && <button type="button" onClick={() => { if (save({ ...reading, dailyGoal: null })) { setGoal(''); setFormError(''); } }}>Clear target</button>}
      </form>
    </div>
    {!draft && formError && <p className="bookError" role="alert">{formError}</p>}
    <details className="readingHistory">
      <summary>Reading history ({days.size} {days.size === 1 ? 'day' : 'days'})</summary>
      <p>Daily totals are compared with your current target.</p>
      {days.size === 0 ? <p>No reading logged yet.</p> : [...days].sort(([a], [b]) => b.localeCompare(a)).map(([date, entries]) => {
        const total = entries.reduce((sum, entry) => sum + entry.minutes, 0);
        return <div className="readingDay" key={date}>
          <div className="readingDayHead"><strong>{formatDate(date)}</strong><span>{total} min{reading.dailyGoal !== null ? ` / ${reading.dailyGoal} min · ${total >= reading.dailyGoal ? 'Target reached' : 'Below target'}` : ''}</span></div>
          {entries.map(entry => <div className="readingEntry" key={entry.id}><span>{entry.minutes} min{entry.bookId ? ` · ${books.find(book => book.id === entry.bookId)?.title}` : ''}</span><div><button type="button" onClick={() => openEntry(entry)} aria-label={`Edit reading log on ${formatDate(date)}, ${entry.minutes} minutes`}>Edit</button><button type="button" className="danger" onClick={() => removeEntry(entry)} aria-label={`Delete reading log on ${formatDate(date)}, ${entry.minutes} minutes`}>Delete</button></div></div>)}
        </div>;
      })}
    </details>
    {draft && <FormDialog title={reading.entries.some(item => item.id === draft.id) ? 'Edit reading log' : 'Log reading'} onClose={() => { setDraft(null); setFormError(''); clearError(); }}>
      <form className="bookForm" onSubmit={saveEntry}>
        {(formError || error) && <p className="bookError bookFormSummary" role="alert">{formError || error}</p>}
        <label>Date<input type="date" required max={today} value={draft.date} onChange={event => setDraft({ ...draft, date: event.target.value })} /></label>
        <label>Minutes read<input type="number" min="1" max="1440" step="1" required value={draft.minutes} onChange={event => setDraft({ ...draft, minutes: event.target.value })} /></label>
        <label>Book (optional)<select value={draft.bookId} onChange={event => setDraft({ ...draft, bookId: event.target.value })}><option value="">No book selected</option>{books.map(book => <option key={book.id} value={book.id}>{book.title} · {book.author}</option>)}</select></label>
        <button type="submit" className="primary">Save reading</button>
      </form>
    </FormDialog>}
  </section>;
}
