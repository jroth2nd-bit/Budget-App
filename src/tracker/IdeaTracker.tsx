import { forwardRef, useEffect, useImperativeHandle, useState, type FormEvent } from 'react';
import { generateHTML } from '@tiptap/core';
import { EditorContent, useEditor } from '@tiptap/react';
import FormDialog from '../FormDialog';
import type { TrackerStorage } from '../TrackerHost';
import tracker from './tracker.js';
import { ideaExtensions, type Idea } from './ideas.js';
import './ideas.css';

const KEY = 'mercy-ledger-v1';
const errorText = (error: unknown) => error instanceof Error ? error.message : String(error);
const emptyIdea = (): Idea => {
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return { id: crypto.randomUUID(), type: 'prompt', title: '', date, completed: false, notes: { type: 'doc', content: [{ type: 'paragraph' }] } };
};

function IdeaForm({ initial, error, onSave, onClose }: { initial: Idea; error: string; onSave: (idea: Idea) => boolean; onClose: () => void }) {
  const [idea, setIdea] = useState(initial);
  const editor = useEditor({
    extensions: ideaExtensions,
    content: initial.notes,
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { 'aria-label': 'Detailed notes', role: 'textbox', 'aria-multiline': 'true' } },
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (editor && onSave({ ...idea, notes: editor.getJSON() })) onClose();
  };
  return <FormDialog title={initial.title ? 'Edit idea' : 'Add idea'} onClose={onClose}>
    <form className="ideaForm" onSubmit={submit}>
      {error && <p role="alert" className="ideaError">{error}</p>}
      <label>Title<input required maxLength={300} value={idea.title} onChange={event => setIdea({ ...idea, title: event.target.value })} /></label>
      <div className="ideaFormRow">
        <label>Idea type<select value={idea.type} onChange={event => setIdea({ ...idea, type: event.target.value === 'tracker' ? 'tracker' : 'prompt' })}><option value="prompt">AI prompts</option><option value="tracker">App tracker ideas</option></select></label>
        <label>Entered date<input required type="date" value={idea.date} onChange={event => setIdea({ ...idea, date: event.target.value })} /></label>
      </div>
      <div className="ideaEditor">
        <span id="idea-notes-label">Detailed notes</span>
        <div className="ideaToolbar" role="toolbar" aria-label="Note formatting">
          {[
            { label: 'Bold', active: editor?.isActive('bold'), run: () => editor?.chain().focus().toggleBold().run() },
            { label: 'Italic', active: editor?.isActive('italic'), run: () => editor?.chain().focus().toggleItalic().run() },
            { label: 'Heading', active: editor?.isActive('heading', { level: 2 }), run: () => editor?.chain().focus().toggleHeading({ level: 2 }).run() },
            { label: 'Bullet list', active: editor?.isActive('bulletList'), run: () => editor?.chain().focus().toggleBulletList().run() },
            { label: 'Numbered list', active: editor?.isActive('orderedList'), run: () => editor?.chain().focus().toggleOrderedList().run() },
          ].map(action => <button key={action.label} type="button" disabled={!editor} aria-pressed={!!action.active} onMouseDown={event => event.preventDefault()} onClick={action.run}>{action.label}</button>)}
        </div>
        <EditorContent editor={editor} />
      </div>
      <button className="primary" type="submit" disabled={!editor}>Save idea</button>
    </form>
  </FormDialog>;
}

export type IdeaTrackerHandle = { openAdd(): void };

const IdeaTracker = forwardRef<IdeaTrackerHandle, { storage: TrackerStorage; onActionReady: (ready: boolean) => void }>(function IdeaTracker({ storage, onActionReady }, ref) {
  const [snapshot, setSnapshot] = useState(() => {
    try {
      const raw = storage.getItem(KEY);
      return { raw, state: raw === null ? tracker.emptyState() : tracker.validateState(JSON.parse(raw)), error: '' };
    } catch (error) {
      return { raw: null, state: null, error: `Could not load ideas: ${errorText(error)}` };
    }
  });
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Idea | null>(null);
  useEffect(() => { onActionReady(!!snapshot.state); return () => onActionReady(false); }, [snapshot.state, onActionReady]);
  useImperativeHandle(ref, () => ({ openAdd: () => { setError(''); setDraft(emptyIdea()); } }), []);

  const save = (ideas: Idea[]) => {
    if (!snapshot.state) return false;
    try {
      if (storage.getItem(KEY) !== snapshot.raw) throw new Error('Tracker data changed in another tab. Reload before editing.');
      const state = tracker.validateState({ ...snapshot.state, ideas });
      const raw = JSON.stringify(state);
      storage.setItem(KEY, raw);
      setSnapshot({ raw, state, error: '' });
      setError('');
      return true;
    } catch (failure) {
      setError(`Could not save your ideas: ${errorText(failure)}`);
      return false;
    }
  };
  const ideas = snapshot.state?.ideas || [];
  const saveIdea = (idea: Idea) => save(ideas.some(item => item.id === idea.id) ? ideas.map(item => item.id === idea.id ? idea : item) : [...ideas, idea]);
  const renderIdea = (idea: Idea) => <li className={`ideaItem${idea.completed ? ' completed' : ''}`} key={idea.id}>
    <div className="ideaItemHead">
      <label className="ideaCheck"><input type="checkbox" checked={idea.completed} onChange={event => saveIdea({ ...idea, completed: event.target.checked })} aria-label={`Mark ${idea.title} ${idea.completed ? 'open' : 'completed'}`} /><span>{idea.title}</span></label>
      <time dateTime={idea.date}>{idea.date}</time>
    </div>
    <details className="ideaDetails"><summary>Notes</summary><div className="ideaNotes" dangerouslySetInnerHTML={{ __html: generateHTML(idea.notes, ideaExtensions) }} /></details>
    <div className="ideaActions"><button type="button" onClick={() => { setError(''); setDraft(idea); }} aria-label={`Edit ${idea.title}`}>Edit</button><button type="button" className="danger" onClick={() => { if (window.confirm(`Delete "${idea.title}"?`)) save(ideas.filter(item => item.id !== idea.id)); }} aria-label={`Delete ${idea.title}`}>Delete</button></div>
  </li>;
  return <div className="ideaPage">
    {snapshot.error && <p role="alert" className="ideaError">{snapshot.error}</p>}
    {error && !draft && <p role="alert" className="ideaError">{error}</p>}
    {snapshot.state && <div className="ideaColumns">
      {([{ type: 'prompt', title: 'AI prompts' }, { type: 'tracker', title: 'App tracker ideas' }] as const).map(group => {
        const items = ideas.filter(idea => idea.type === group.type).sort((a, b) => b.date.localeCompare(a.date));
        const open = items.filter(idea => !idea.completed);
        const completed = items.filter(idea => idea.completed);
        return <section className="card ideaGroup" aria-label={group.title} key={group.type}>
          <div className="ideaGroupHeader"><h2>{group.title}</h2><span>{open.length} open</span></div>
          {open.length === 0 ? <p className="ideaEmpty">No open ideas.</p> : <ul className="ideaList ideaOpenList">{open.map(renderIdea)}</ul>}
          <details className="ideaCompleted">
            <summary>Completed ({completed.length})</summary>
            {completed.length === 0 ? <p className="ideaEmpty">No completed ideas yet.</p> : <ul className="ideaList">{completed.map(renderIdea)}</ul>}
          </details>
        </section>;
      })}
    </div>}
    {draft && <IdeaForm key={draft.id} initial={draft} error={error} onSave={saveIdea} onClose={() => { setDraft(null); setError(''); }} />}
  </div>;
});

export default IdeaTracker;
