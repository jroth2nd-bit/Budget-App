import type { ReactNode } from 'react';
import { BookIcon, BuildsIcon, ChoreIcon, IdeaIcon, IncomeHistoryIcon, MercyIcon, SkillsIcon, StoicIcon, TransactionsIcon, WeightIcon } from './NavIcons';
import { dateKey, getPaycheckPeriod } from './recurrence';
import type { Income, IncomeHistoryData } from './types';
import type { TrackerSummary } from './TrackerHost';
import type { TrackerPage } from './tracker/TrackerView';
import tracker from './tracker/tracker.js';
import { dateNumber, dateString, expectedWeight, trackStatus } from './tracker/weight.js';
import { currentStoicStreak, stoicCompletion } from './tracker/stoic.js';
import { choreDueStatus, sortedPrioritizedChores } from './tracker/chores.js';
import { useToday } from './useToday';
import './overview.css';

export type OverviewPage = 'transactions' | 'income-history' | TrackerPage;
type Data = { incomes: Income[]; salary: IncomeHistoryData; budgetStatus: 'off' | 'loading' | 'saved' | 'saving' | 'error'; trackers: TrackerSummary; today: string };
type Card = { id: OverviewPage; title: string; icon: ReactNode; summary: (data: Data) => ReactNode; accent: string };

const formatDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
const formatPercent = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;

function trackerSummary(data: Data, render: (state: Extract<TrackerSummary, { status: 'ready' }>['data']) => ReactNode) {
  if (data.trackers.status === 'loading') return <p>Loading tracker data…</p>;
  if (data.trackers.status === 'error') return <p className="overviewError">{data.trackers.message}</p>;
  return render(data.trackers.data);
}

export const overviewCards: Card[] = [
  {
    id: 'transactions', title: 'Budget Tracker', icon: <TransactionsIcon />, accent: 'budget',
    summary: ({ incomes, today, budgetStatus }) => {
      if (budgetStatus === 'loading') return <p>Loading budget data…</p>;
      if (budgetStatus === 'error') return <p className="overviewError">Budget sync failed; summary unavailable.</p>;
      const next = getPaycheckPeriod(incomes).nextPaycheck;
      const days = next ? dateNumber(dateKey(next)) - dateNumber(today) : null;
      return days === null || !next
        ? <><span className="overviewLabel">Until next paycheck</span><strong>Not scheduled</strong></>
        : <div className="overviewPaycheck">
          <div className="overviewPaycheckMetrics">
            <div><span className="overviewLabel">Time to payday</span><strong>{days} {days === 1 ? 'day' : 'days'}</strong></div>
            <div><span className="overviewLabel">Next payday</span><strong className="overviewPaydayDate">{formatDate(dateKey(next))}</strong></div>
          </div>
          <div className="overviewCountdown" aria-hidden="true">
            {Array.from({ length: Math.min(days, days > 7 ? 6 : 7) }, (_, index) => {
              const date = new Date(`${dateString(dateNumber(today) + index + 1)}T00:00:00Z`);
              return <span className={`overviewCountdownDay${index + 1 === days ? ' payday' : ''}`} key={index}>
                <span>{date.toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' })}</span><b>{date.getUTCDate()}</b>
              </span>;
            })}
            {days > 7 && <span className="overviewCountdownMore"><span>More</span><b>+{days - 6}</b></span>}
          </div>
        </div>;
    },
  },
  {
    id: 'weight-tracker', title: 'Weight Tracker', icon: <WeightIcon />, accent: 'weight',
    summary: data => trackerSummary(data, state => {
      const plan = state.weight.plans.find(item => item.status === 'active');
      const entries = [...state.weight.weighIns].sort((a, b) => b.date.localeCompare(a.date));
      const latest = entries[0];
      const planEntry = entries.find(entry => entry.planId === plan?.id);
      const status = planEntry ? trackStatus(planEntry.weight - planEntry.expectedWeight) : null;
      const elapsed = plan ? Math.floor(100 * Math.max(0, Math.min(1, (dateNumber(data.today) - dateNumber(plan.startDate)) / (dateNumber(plan.plannedEndDate) - dateNumber(plan.startDate))))) : null;
      return <>
        <div className="overviewWeightMetrics">
          <div><span className="overviewLabel">Days remaining</span><strong>{plan ? Math.max(0, dateNumber(plan.plannedEndDate) - dateNumber(data.today)) : '—'}</strong></div>
          <div><span className="overviewLabel">Last weigh-in</span><strong>{latest ? `${latest.weight.toFixed(1)} lb` : '—'}</strong><small>{latest ? latest.date : 'No weigh-ins yet'}</small></div>
          <div><span className="overviewLabel">Expected today</span><strong>{plan ? `${expectedWeight(plan, data.today).toFixed(1)} lb` : '—'}</strong></div>
          <div><span className="overviewLabel">Target weight</span><strong>{plan ? `${plan.targetWeight.toFixed(1)} lb` : '—'}</strong></div>
        </div>
        {plan && elapsed !== null && <div className="overviewWeightTimeline">
          <span aria-label={`Plan time, ${elapsed}% elapsed`}>Plan time</span>
          <span className="overviewWeightTimelineBar" role="progressbar" aria-label="Plan time elapsed" aria-valuemin={0} aria-valuemax={100} aria-valuenow={elapsed}><span style={{ width: `${elapsed}%` }} /></span>
          <time dateTime={plan.plannedEndDate}>Ends {formatDate(plan.plannedEndDate)}</time>
        </div>}
        <span className={`overviewWeightStatus${status ? ` ${status.toLowerCase().replace(/ /g, '-')}` : ''}`}>{status || (plan ? 'Awaiting plan weigh-in' : 'No active plan')}</span>
      </>;
    }),
  },
  {
    id: 'income-history', title: 'Salary Tracker', icon: <IncomeHistoryIcon />, accent: 'salary',
    summary: ({ salary, budgetStatus }) => {
      if (budgetStatus === 'loading') return <p>Loading salary data…</p>;
      if (budgetStatus === 'error') return <p className="overviewError">Salary sync failed; summary unavailable.</p>;
      const entries = [...salary.entries].sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
      const first = entries[0], last = entries[entries.length - 1], previous = entries[entries.length - 2];
      const total = first && last && entries.length > 1 && first.annualIncome !== 0 ? (last.annualIncome - first.annualIncome) / first.annualIncome * 100 : null;
      const latest = last && previous && previous.annualIncome !== 0 ? (last.annualIncome - previous.annualIncome) / previous.annualIncome * 100 : null;
      return <div className="overviewSalaryMetrics">
        <div><span className="overviewLabel">Since first entry</span><strong>{total === null ? '—' : formatPercent(total)}</strong><small>{total === null ? (first?.annualIncome === 0 && entries.length > 1 ? 'First salary is zero' : 'Not enough data') : `Since ${formatDate(first.effectiveDate)}`}</small></div>
        <div><span className="overviewLabel">Latest change</span><strong>{latest === null ? '—' : formatPercent(latest)}</strong><small>{latest === null ? (previous?.annualIncome === 0 ? 'Previous salary is zero' : 'Not enough data') : formatDate(last.effectiveDate)}</small></div>
      </div>;
    },
  },
  {
    id: 'mercy-ledger', title: 'Mercy Tracker', icon: <MercyIcon />, accent: 'mercy',
    summary: data => trackerSummary(data, state => {
      const counters = tracker.calculate(state).counters;
      const rows = Object.entries(tracker.rules).flatMap(([source, rarities]) => Object.entries(rarities).map(([rarity, rule]) => {
        const counter = counters[source][rarity];
        return { source, rarity, rule, ...counter, remaining: Math.max(0, rule.threshold - counter.count) };
      }));
      const known = rows.filter(row => row.known).sort((a, b) => a.remaining - b.remaining || tracker.nextChance(b.rule, b.count) - tracker.nextChance(a.rule, a.count));
      return known.length ? <><div className="overviewMercyRows">{known.slice(0, 3).map(row => <div className="overviewMercyRow" key={`${row.source}-${row.rarity}`}>
        <div><span>{row.source} · {row.rarity}</span><span>{row.remaining === 0 ? 'In mercy' : `${row.remaining} to mercy`}</span></div>
        <div className="overviewMercyBar" aria-hidden="true"><span style={{ width: `${Math.min(100, row.count / row.rule.threshold * 100)}%` }} /></div>
      </div>)}</div><small>{rows.some(row => !row.known) ? 'Some counters are unknown' : 'Closest known counters'}</small></> : <p>No known shard counters yet.</p>;
    }),
  },
  {
    id: 'champion-builds', title: 'Champion Builds Tracker', icon: <BuildsIcon />, accent: 'champions',
    summary: data => trackerSummary(data, state => <><span className="overviewLabel">Fully built champions</span><strong>{state.champions.filter(champion => tracker.buildCompletion(champion.statuses).complete === 6).length} / {state.champions.length}</strong><small>All six fields complete</small></>),
  },
  {
    id: 'bjj-skills', title: 'BJJ Tracker', icon: <SkillsIcon />, accent: 'bjj',
    summary: data => trackerSummary(data, state => {
      const { reviewed, total } = tracker.getBjjReviewProgress(state.bjj, data.today);
      const reviewText = total > 0 ? `${reviewed}/${total}` : 'No reviewable skills yet.';
      const skills = tracker.bjjLearningPriorities(state.bjj.skills, state.bjj.blackLotusSkillIds);
      return <>
        {reviewText && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span className="overviewLabel">Daily review</span><strong>{reviewText}</strong></div>}
        {skills.length ? <>
          <span className="overviewLabel">Learning priorities</span>
          <ul>
            {skills.map(({ skill, confidence }) => {
              const confText = confidence ? `${confidence}% confidence` : 'No data';
              return <li key={skill.id}><span>{skill.name}</span><small>{skill.workOnNext ? 'Focus' : confText}</small></li>;
            })}
          </ul>
        </> : <p>No learning priorities yet.</p>}
      </>;
    }),
  },
  {
    id: 'book-tracker', title: 'Book Tracker', icon: <BookIcon />, accent: 'books',
    summary: data => trackerSummary(data, state => {
      const readBooks = state.books.filter(book => book.read);
      const total = state.books.length;
      const genres = new Map<string, number>();
      readBooks.forEach(book => genres.set(book.genre, (genres.get(book.genre) || 0) + 1));
      const highest = Math.max(0, ...genres.values());
      const topGenres = [...genres].filter(([, count]) => count === highest).map(([genre]) => genre).sort();
      const genre = topGenres.length > 1 ? `${topGenres.length} genres tied` : topGenres[0] || 'None yet';
      const minutes = state.reading.entries.filter(entry => entry.date === data.today).reduce((sum, entry) => sum + entry.minutes, 0);
      const daysRead = new Set(state.reading.entries.map(entry => entry.date)).size;
      const goal = state.reading.dailyGoal;
      return <div className="overviewBooks">
        <div className="overviewBooksMetrics">
          <strong>{readBooks.length} <span>read</span></strong>
          <strong>{total - readBooks.length} <span>unread</span></strong>
          <small>{total} total</small>
        </div>
        <div className="overviewBooksBar" aria-hidden="true"><span style={{ width: `${total ? readBooks.length / total * 100 : 0}%` }} /></div>
        <div className="overviewBooksGenre" title={topGenres.length > 1 ? topGenres.join(', ') : undefined}><span>Most-read genre</span><strong>{genre}</strong></div>
        <div className="overviewReading">
          <div className="overviewReadingMetrics"><span>Today <strong>{minutes}{goal === null ? ' min · No target' : ` / ${goal} min`}</strong></span><span><strong>{daysRead}</strong> {daysRead === 1 ? 'day' : 'days'} read</span></div>
          {goal !== null && <div className="overviewReadingBar" role="progressbar" aria-label="Today's reading target" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(minutes, goal)} aria-valuetext={`${minutes} of ${goal} minutes`}><span style={{ width: `${Math.min(100, minutes / goal * 100)}%` }} /></div>}
        </div>
      </div>;
    }),
  },
  {
    id: 'idea-tracker', title: 'Idea Tracker', icon: <IdeaIcon />, accent: 'ideas',
    summary: data => trackerSummary(data, state => {
      const open = state.ideas.filter(idea => !idea.completed);
      const prompts = open.filter(idea => idea.type === 'prompt').length;
      const trackers = open.length - prompts;
      return <><span className="overviewLabel">Open ideas</span><strong>{open.length}</strong><small>{prompts} AI {prompts === 1 ? 'prompt' : 'prompts'} · {trackers} tracker {trackers === 1 ? 'idea' : 'ideas'}</small></>;
    }),
  },
  {
    id: 'chore-tracker', title: 'Chore Tracker', icon: <ChoreIcon />, accent: 'chores',
    summary: data => trackerSummary(data, state => {
      const chores = sortedPrioritizedChores(state.chores).slice(0, 3);
      return chores.length ? <>
        <span className="overviewLabel">Next up</span>
        <ul>{chores.map(chore => <li key={chore.id}><span>{chore.title}</span><small>{choreDueStatus(chore, data.today)}</small></li>)}</ul>
      </> : <p>{state.chores.some(chore => chore.recurring || chore.completions.length === 0) ? 'No chores with a due date yet.' : 'No active chores yet.'}</p>;
    }),
  },
  {
    id: 'daily-stoic', title: 'Daily Stoic', icon: <StoicIcon />, accent: 'stoic',
    summary: data => trackerSummary(data, state => {
      const today = state.stoic.entries.find(entry => entry.date === data.today);
      const completion = stoicCompletion(today);
      const status = completion.dayDone
        ? 'Completed Today'
        : `Morning: ${completion.morningDone ? 'Done' : 'Pending'} | Evening: ${completion.eveningDone ? 'Done' : 'Pending'}`;
      const streak = currentStoicStreak(state.stoic.entries, data.today);
      return <><span className="overviewLabel">Today</span><strong>{status}</strong><small>🔥 {streak}-day streak</small></>;
    }),
  },
];

export default function OverviewDashboard({ incomes, salary, budgetStatus, trackers, onNavigate, onAddWeighIn, canAddWeighIn, onAddBook, canAddBook }: Omit<Data, 'today'> & { onNavigate: (page: OverviewPage) => void; onAddWeighIn: () => void; canAddWeighIn: boolean; onAddBook: () => void; canAddBook: boolean }) {
  const today = useToday();
  const data = { incomes, salary, budgetStatus, trackers, today };
  return <section className="overviewDashboard" aria-label="Tracker overview">
    {overviewCards.map(card => card.id === 'weight-tracker' || card.id === 'book-tracker' ? <article key={card.id} className={`overviewCard card overview-${card.accent}`}>
      <button type="button" className={`overviewQuickNavigate${card.id === 'weight-tracker' ? ' overviewWeightNavigate' : ''}`} onClick={() => onNavigate(card.id)}>
        <span className="overviewCardHead"><span className="overviewIcon">{card.icon}</span><span>{card.title}</span><span className="overviewArrow" aria-hidden="true">→</span></span>
        <div className="overviewContent">{card.summary(data)}</div>
      </button>
      <button type="button" className="overviewQuickAction" disabled={trackers.status !== 'ready' || (card.id === 'weight-tracker' ? !canAddWeighIn : !canAddBook)} onClick={card.id === 'weight-tracker' ? onAddWeighIn : onAddBook}>{card.id === 'weight-tracker' ? '+ Add weigh-in' : '+ Add Book'}</button>
    </article> : <button key={card.id} type="button" className={`overviewCard card overview-${card.accent}`} data-belt={card.id === 'bjj-skills' && trackers.status === 'ready' ? trackers.data.bjj.belt.toLowerCase() : undefined} onClick={() => onNavigate(card.id)}>
      <span className="overviewCardHead"><span className="overviewIcon">{card.icon}</span><span>{card.title}</span><span className="overviewArrow" aria-hidden="true">→</span></span>
      <div className="overviewContent">{card.summary(data)}</div>
    </button>)}
  </section>;
}
