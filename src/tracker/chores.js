import { dateNumber, validDate } from "./weight.js";

export function validateChores(value, legacy = false) {
  if (!Array.isArray(value)) throw new Error("Missing chores.");
  const ids = new Set();
  return value.map(chore => {
    if (!chore || typeof chore !== "object" || typeof chore.id !== "string" || !chore.id.trim() || chore.id.length > 100 || ids.has(chore.id)) throw new Error("Invalid or duplicate chore ID.");
    ids.add(chore.id);
    if (typeof chore.title !== "string" || !chore.title.trim() || chore.title.length > 200) throw new Error("Chore name must be between 1 and 200 characters.");
    if (typeof chore.description !== "string" || chore.description.length > 4000 || typeof chore.notes !== "string" || chore.notes.length > 4000) throw new Error("Chore description and notes must each be 4,000 characters or fewer.");
    if (typeof chore.recurring !== "boolean" || (chore.dueDate !== null && !validDate(chore.dueDate))) throw new Error("Invalid chore type or due date.");
    const reminderDays = legacy ? null : chore.reminderDays;
    if (reminderDays !== null && (!chore.recurring || !Number.isSafeInteger(reminderDays) || reminderDays < 1 || reminderDays > 1000000)) throw new Error("Chore reminder interval must be a whole number between 1 and 1,000,000 days.");
    if (!Array.isArray(chore.completions) || (!chore.recurring && chore.completions.length > 1)) throw new Error("Invalid chore completion history.");
    const completionIds = new Set();
    const completions = chore.completions.map(entry => {
      if (!entry || typeof entry !== "object" || typeof entry.id !== "string" || !entry.id.trim() || entry.id.length > 100 || completionIds.has(entry.id) || !validDate(entry.date)) throw new Error("Invalid or duplicate chore completion.");
      completionIds.add(entry.id);
      return { id: entry.id, date: entry.date };
    });
    return { id: chore.id, title: chore.title.trim(), description: chore.description, notes: chore.notes, dueDate: chore.dueDate, recurring: chore.recurring, reminderDays, completions };
  });
}

export function lastChoreCompletion(chore) {
  return chore.completions.reduce((latest, entry) => latest === null || entry.date > latest ? entry.date : latest, null);
}

export function choreDueDay(chore) {
  const last = lastChoreCompletion(chore);
  const manual = chore.dueDate === null ? null : dateNumber(chore.dueDate);
  const reminder = chore.recurring && chore.reminderDays !== null && last !== null ? dateNumber(last) + chore.reminderDays : null;
  return manual === null ? reminder : reminder === null ? manual : Math.min(manual, reminder);
}

export function choreDueStatus(chore, today) {
  const due = choreDueDay(chore);
  if (due === null) return null;
  const difference = due - dateNumber(today);
  if (difference === 0) return "Due today";
  const days = Math.abs(difference);
  return difference < 0 ? `${days} ${days === 1 ? "day" : "days"} overdue` : `Due in ${days} ${days === 1 ? "day" : "days"}`;
}

export function sortedPrioritizedChores(chores) {
  return chores
    .filter(chore => chore.recurring || chore.completions.length === 0)
    .map(chore => ({ chore, due: choreDueDay(chore), last: lastChoreCompletion(chore) }))
    .filter(item => item.due !== null)
    .sort((a, b) => a.due - b.due || (a.last || "").localeCompare(b.last || "") || a.chore.title.localeCompare(b.chore.title) || a.chore.id.localeCompare(b.chore.id))
    .map(item => item.chore);
}

export function daysSinceChore(date, today) {
  return dateNumber(today) - dateNumber(date);
}
