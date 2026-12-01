import { mountBjjJournal } from "./bjjJournal.js";
import { bjjMoveHistory, compareBjjMoveActivity, isBjjPositionOnly } from "./bjjJournalData.js";

export function mount(root, trackerStorage, T, onBeltChange) {
  const document = { body: root.querySelector('.tracker-surface'), getElementById: id => root.getElementById(id), querySelector: selector => root.querySelector(selector), querySelectorAll: selector => root.querySelectorAll(selector), createElement: tag => window.document.createElement(tag), get activeElement() { return root.activeElement; } };



const STORAGE_KEY = "mercy-ledger-v1";
const $ = id => document.getElementById(id);
const options = {
  practice: { unset: "Unset", not_yet: "Not yet", learning: "Learning", sometimes: "Sometimes", consistently: "Consistently" },
  live: { unset: "Unset", not_yet: "Not yet", learning: "Learning", sometimes: "Sometimes", consistently: "Consistently" },
  preference: { unset: "Unset", low: "Low", medium: "Medium", high: "High" },
  mastered: { false: "Not mastered", true: "Mastered" },
  workOnNext: { false: "No", true: "Yes" }
};
const columns = [
  { key: "name", label: "Skill" }, { key: "workOnNext", label: "Focus" }, { key: "type", label: "Type" }, { key: "positions", label: "Starting position" },
  { key: "description", label: "Description" }, { key: "link", label: "Video link" },
  { key: "practice", label: "Practice" },
  { key: "live", label: "Live rolls" }, { key: "confidence", label: "Confidence" },
  { key: "mastered", label: "Mastery" }
];
const visibleColumns = columns.filter(column => !["description", "link"].includes(column.key));
let state = T.emptyState();
let snapshot = null;
let failed = false;
let editingId = null;
let editingTypeId = null;
let editingPositionsId = null;
let sort = "confidence";
let direction = "descending";
const filters = Object.fromEntries(columns.map(column => [column.key, ""]));
const expanded = new Set();
const expandedDetails = new Set();
let typeFilterChoices = [];
let positionFilterChoices = [];
let journal;

function node(tag, className, text) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (text !== undefined) result.textContent = text;
  return result;
}

function addOptions(select, values) {
  for (const [value, label] of Object.entries(values)) {
    const option = node("option", "", label);
    option.value = value;
    select.append(option);
  }
}

function typePicker(value, label, onChange) {
  const picker = node("details", "bjj-type-picker");
  const summary = node("summary");
  const selected = node("span", "", value || "Choose a type");
  summary.append(selected);
  summary.title = value;
  summary.setAttribute("aria-label", `${label}: ${value || "Choose a type"}`);
  const list = node("div", "bjj-type-options");
  const types = [...T.bjjTypes];
  if (value && !types.includes(value)) types.push(value);
  for (const choice of [...types.map(type => ({ type, custom: false })), { type: "", custom: true }]) {
    const text = choice.custom ? "Custom type…" : choice.type;
    const button = node("button", "", text);
    button.type = "button";
    button.title = text;
    button.addEventListener("click", () => {
      picker.open = false;
      onChange(choice, picker);
      if (picker.isConnected && !$("bjj-type-dialog").open) summary.focus();
    });
    list.append(button);
  }
  picker.append(summary, list);
  picker.addEventListener("keydown", event => {
    if (event.key === "Escape" && picker.open) {
      event.preventDefault();
      event.stopPropagation();
      picker.open = false;
      summary.focus();
    }
  });
  picker.addEventListener("focusout", event => {
    if (!picker.contains(event.relatedTarget)) picker.open = false;
  });
  return picker;
}

function positionFields(container, positions) {
  const fieldset = node("fieldset", "bjj-position-fields");
  fieldset.append(node("legend", "", "Starting positions (optional)"));
  const choices = node("div", "bjj-position-choices");
  for (const position of T.bjjPositions) {
    const label = node("label");
    const input = node("input");
    input.type = "checkbox";
    input.value = position;
    input.checked = positions.includes(position);
    label.append(input, node("span", "", position));
    choices.append(label);
  }
  const label = node("label", "", "Custom positions (one per line)");
  const textarea = node("textarea");
  textarea.rows = 3;
  textarea.value = positions.filter(position => !T.bjjPositions.includes(position)).join("\n");
  label.append(textarea);
  fieldset.append(choices, label);
  container.replaceChildren(fieldset);
}

function readPositions(container) {
  return [
    ...[...container.querySelectorAll('input[type="checkbox"]:checked')].map(input => input.value),
    ...container.querySelector("textarea").value.split(/\r?\n/).map(value => value.trim()).filter(Boolean)
  ];
}

function positionControl(skill) {
  const button = node("button", "bjj-cell-button bjj-edit-text", skill.positions.join(", ") || "Add positions");
  button.type = "button";
  button.title = skill.positions.join(", ") || "Add positions";
  button.setAttribute("aria-label", `Edit starting positions for ${skill.name}`);
  button.addEventListener("click", () => {
    editingPositionsId = skill.id;
    $("bjj-positions-title").textContent = `Starting positions: ${skill.name}`;
    $("bjj-positions-error").textContent = "";
    positionFields($("bjj-edit-positions"), skill.positions);
    $("bjj-positions-dialog").showModal();
  });
  return button;
}

function notify(message, error = false) {
  $("bjj-status").classList.toggle("status-error", error);
  $("bjj-status-text").textContent = error ? "NEEDS ATTENTION" : "SAVED TO CACHE";
  $("bjj-notice").textContent = error ? message : "";
  $("bjj-notice").hidden = !error;
}

function save(bjj, errorTarget) {
  try {
    if (failed) throw new Error("Saved data could not be loaded. Import a backup in Administration.");
    const next = T.validateState({ ...state, bjj });
    if (trackerStorage.getItem(STORAGE_KEY) !== snapshot) throw new Error("Data changed in another page. Reload this page before saving.");
    const serialized = JSON.stringify(next);
    trackerStorage.setItem(STORAGE_KEY, serialized);
    snapshot = serialized;
    state = next;
    render();
    notify("Saved locally.");
    return true;
  } catch (error) {
    notify(`Could not save your data: ${error.message}`, true);
    if (errorTarget) $(errorTarget).textContent = error.message;
    return false;
  }
}

function update(skill, patch, errorTarget) {
  return save({ ...state.bjj, skills: state.bjj.skills.map(item => item.id === skill.id ? { ...item, ...patch } : item) }, errorTarget);
}

function textControl(skill, key) {
  const input = node("input", "bjj-inline-control");
  input.type = key === "link" ? "url" : "text";
  input.value = skill[key];
  input.maxLength = key === "link" ? 2048 : 100;
  input.setAttribute("aria-label", `${columns.find(column => column.key === key).label} for ${skill.name}`);
  input.addEventListener("change", () => {
    if (input.value === skill[key]) return;
    if (!update(skill, { [key]: input.value.trim() })) input.value = skill[key];
  });
  return input;
}

function typeControl(skill) {
  return typePicker(skill.type, `Type for ${skill.name}`, choice => {
    if (choice.custom) {
      editingTypeId = skill.id;
      $("bjj-type-title").textContent = `Custom type: ${skill.name}`;
      $("bjj-type-custom").value = T.bjjTypes.includes(skill.type) ? "" : skill.type;
      $("bjj-type-error").textContent = "";
      $("bjj-type-dialog").showModal();
      $("bjj-type-custom").focus();
    } else if (choice.type !== skill.type) update(skill, { type: choice.type });
  });
}

function selectControl(skill, key) {
  const select = node("select", "bjj-inline-control");
  addOptions(select, options[key]);
  select.value = skill[key];
  select.setAttribute("aria-label", `${columns.find(column => column.key === key).label} for ${skill.name}`);
  select.addEventListener("change", () => {
    if (!update(skill, { [key]: select.value })) select.value = skill[key];
  });
  return select;
}

function descriptionControl(skill) {
  const button = node("button", "bjj-cell-button bjj-edit-text", skill.description || "Add description");
  button.type = "button";
  button.title = skill.description || "Add description";
  button.setAttribute("aria-label", `Edit description for ${skill.name}`);
  button.addEventListener("click", () => {
    editingId = skill.id;
    $("bjj-text-title").textContent = `Description: ${skill.name}`;
    $("bjj-text").value = skill.description;
    $("bjj-text-error").textContent = "";
    $("bjj-text-dialog").showModal();
  });
  return button;
}

function masteryControl(skill) {
  const wrapper = node("div");
  const button = node("button", "bjj-mastery bjj-edit-text", skill.mastered ? "Mastered" : "Not mastered");
  button.type = "button";
  button.dataset.skillId = skill.id;
  button.setAttribute("aria-label", `Mastered: ${skill.name}`);
  button.setAttribute("aria-pressed", String(skill.mastered));
  button.addEventListener("click", () => {
    const view = button.closest(".bjj-cards") ? $("bjj-cards") : $("bjj-list");
    const focused = document.activeElement === button;
    if (update(skill, { mastered: !skill.mastered }) && focused) {
      const replacement = [...view.querySelectorAll(".bjj-mastery")].find(item => item.dataset.skillId === skill.id);
      if (replacement) replacement.focus();
    }
  });
  wrapper.append(button);
  if (!skill.mastered && skill.practice === "consistently" && skill.live === "consistently") wrapper.append(node("span", "bjj-suggest", "Ready to consider"));
  return wrapper;
}

function workOnNextControl(skill) {
  const input = node("input", "bjj-work-next");
  input.type = "checkbox";
  input.checked = skill.workOnNext;
  input.dataset.skillId = skill.id;
  input.setAttribute("aria-label", `Focus: ${skill.name}`);
  input.addEventListener("change", () => {
    const focused = document.activeElement === input;
    if (update(skill, { workOnNext: input.checked })) {
      if (focused) [...document.querySelectorAll(".bjj-work-next")].find(item => item.dataset.skillId === skill.id)?.focus();
    } else input.checked = skill.workOnNext;
  });
  return input;
}

function control(skill, key) {
  if (key === "name") return textControl(skill, key);
  if (key === "workOnNext") return workOnNextControl(skill);
  if (key === "type") return typeControl(skill);
  if (key === "positions") return positionControl(skill);
  if (key === "confidence") {
    const value = T.bjjConfidence(skill);
    const output = node("span", "bjj-confidence", value === null ? "Not enough data" : `${value}%`);
    output.setAttribute("aria-label", `Confidence for ${skill.name}: ${output.textContent}`);
    return output;
  }
  if (key === "description") return descriptionControl(skill);
  if (key === "mastered") return masteryControl(skill);
  if (key === "link") {
    const wrapper = node("div");
    const input = textControl(skill, key);
    input.placeholder = "HTTPS video link";
    wrapper.append(input);
    if (skill.link) {
      const link = node("a", "bjj-link", "Open video ↗");
      link.href = skill.link;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      wrapper.append(link);
    }
    return wrapper;
  }
  return selectControl(skill, key);
}

function deleteControl(skill) {
  const button = node("button", "button button-quiet build-delete", "Delete");
  button.type = "button";
  button.setAttribute("aria-label", `Delete ${skill.name}`);
  button.addEventListener("click", () => {
    if (window.confirm(`Delete the skill "${skill.name}"?`)) {
      if (save({ ...state.bjj, skills: state.bjj.skills.filter(item => item.id !== skill.id), trackedSkillIds: state.bjj.trackedSkillIds.filter(id => id !== skill.id), blackLotusSkillIds: state.bjj.blackLotusSkillIds.filter(id => id !== skill.id) })) { expanded.delete(skill.id); expandedDetails.delete(skill.id); }
    }
  });
  return button;
}

function detailsContent(skill) {
  const content = node("div", "bjj-details-content");
  if (!isBjjPositionOnly(skill)) {
    const history = bjjMoveHistory(state.bjj, skill.id);
    const section = node("div", "bjj-skill-history");
    section.append(node("strong", "", "Move history"));
    const stats = node("dl", "bjj-history-stats");
    for (const [label, date, count] of [
      ["Practiced", history.practiced, `Class sessions: ${history.practiceCount}`],
      ["Tried", history.attempted, `Roll sessions: ${history.attemptCount}`],
      ["Landed", history.landed, `Landings: ${history.landedCount}`]
    ]) {
      const stat = node("div", "bjj-history-stat");
      stat.append(node("dt", "", label), node("dd", "bjj-history-date", date ?? "Never"), node("dd", "bjj-history-count", count));
      stats.append(stat);
    }
    section.append(stats);
    content.append(section);
  }
  for (const key of ["description", "link"]) {
    const column = columns.find(item => item.key === key);
    const wrapper = node("div", `bjj-details-${key}`);
    wrapper.append(node("label", "", column.label.toUpperCase()), control(skill, key));
    content.append(wrapper);
  }
  const flag = node("label", "bjj-track-flag");
  const input = node("input");
  input.type = "checkbox";
  input.checked = state.bjj.blackLotusSkillIds.includes(skill.id);
  input.disabled = isBjjPositionOnly(skill) && !input.checked;
  input.setAttribute("aria-label", `Black Lotus lesson plan: ${skill.name}`);
  input.addEventListener("change", () => {
    const blackLotusSkillIds = input.checked ? [...state.bjj.blackLotusSkillIds, skill.id] : state.bjj.blackLotusSkillIds.filter(id => id !== skill.id);
    if (!save({ ...state.bjj, blackLotusSkillIds })) input.checked = !input.checked;
  });
  flag.append(input, node("span", "", input.disabled ? "Position type (not a move)" : "Black Lotus lesson plan"));
  content.append(flag, deleteControl(skill));
  return content;
}

function getToday() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function editSkillDetails(skill) {
  editingId = skill.id;
  const dialog = $("bjj-daily-skill-dialog");
  const title = $("bjj-daily-skill-title");
  title.textContent = `Edit ${skill.name}`;
  
  const content = $("bjj-daily-skill-content");
  content.replaceChildren();
  
  for (const column of columns) {
    if (column.key !== "name") {
      const wrapper = node("div");
      wrapper.append(node("label", "", column.label.toUpperCase()), control(skill, column.key));
      content.append(wrapper);
    }
  }
  
  dialog.showModal();
}

function renderDailyReview() {
  const today = getToday();
  const content = $("bjj-daily-review-content");
  content.replaceChildren();
  
  const skill = T.getTodaySkillReview(state.bjj, today);
  if (!skill) {
    const empty = node("div", "bjj-daily-review-empty");
    empty.textContent = "All skills reviewed! Complete rotation will reset at midnight.";
    content.append(empty);
    return;
  }
  
  const { reviewed, total } = T.getBjjReviewProgress(state.bjj, today);
  
  const card = node("div", "bjj-daily-review-card");
  const skillInfo = node("div", "bjj-daily-review-skill");
  
  const skillNameButton = node("button", "bjj-daily-review-skill-name");
  skillNameButton.type = "button";
  skillNameButton.textContent = skill.name;
  skillNameButton.title = "Click to edit skill details";
  skillNameButton.addEventListener("click", () => {
    editSkillDetails(skill);
  });
  skillInfo.append(skillNameButton);
  
  skillInfo.append(node("div", "bjj-daily-review-skill-type", skill.type));
  skillInfo.append(node("div", "bjj-daily-review-progress", `Progress: ${reviewed + 1} of ${total} skills reviewed`));
  card.append(skillInfo);
  
  const reviewButton = node("button", "bjj-daily-review-button", "Reviewed");
  reviewButton.addEventListener("click", () => {
    if (!save(T.markSkillReviewedToday(state.bjj, skill.id, today))) return;
    renderDailyReview();
  });
  card.append(reviewButton);
  
  content.append(card);
}

function render() {
  document.body.dataset.belt = state.bjj.belt.toLowerCase();
  onBeltChange(document.body.dataset.belt);
  renderDailyReview();
  const typeFilter = document.querySelector('[data-bjj-filter="type"]');
  if (typeFilter) {
    const types = [...T.bjjTypes];
    for (const skill of state.bjj.skills) {
      if (!types.includes(skill.type)) types.push(skill.type);
    }
    if (filters.type && !types.includes(filters.type)) types.push(filters.type);
    if (types.length !== typeFilterChoices.length || types.some((type, index) => type !== typeFilterChoices[index])) {
      typeFilter.replaceChildren();
      addOptions(typeFilter, { "": "All" });
      for (const type of types) {
        const option = node("option", "", type);
        option.value = type;
        typeFilter.append(option);
      }
      typeFilter.value = filters.type;
      typeFilterChoices = types;
    }
  }
  const positionFilter = document.querySelector('[data-bjj-filter="positions"]');
  if (positionFilter) {
    const positions = [...T.bjjPositions];
    for (const skill of state.bjj.skills) for (const position of skill.positions) {
      if (!positions.includes(position)) positions.push(position);
    }
    if (filters.positions && filters.positions !== "none") {
      const selected = JSON.parse(filters.positions);
      if (!positions.includes(selected)) positions.push(selected);
    }
    if (positions.length !== positionFilterChoices.length || positions.some((position, index) => position !== positionFilterChoices[index])) {
      positionFilter.replaceChildren();
      addOptions(positionFilter, { "": "All", none: "No position" });
      for (const position of positions) {
        const option = node("option", "", position);
        option.value = JSON.stringify(position);
        positionFilter.append(option);
      }
      positionFilter.value = filters.positions;
      positionFilterChoices = positions;
    }
  }
  $("bjj-belt").value = state.bjj.belt;
  $("bjj-stripes").value = String(state.bjj.stripes);
  const belt = $("bjj-belt-display");
  const rankBar = node("div", "bjj-rank-bar");
  for (let i = 0; i < state.bjj.stripes; i++) rankBar.append(node("span", "bjj-stripe"));
  belt.replaceChildren(rankBar);
  belt.setAttribute("aria-label", `${state.bjj.belt} belt, ${state.bjj.stripes} white ${state.bjj.stripes === 1 ? "stripe" : "stripes"}`);
  const nextBelt = T.bjjBelts[T.bjjBelts.indexOf(state.bjj.belt) + 1];
  $("bjj-next").textContent = state.bjj.stripes < 4 ? `Next: ${state.bjj.stripes + 1} ${state.bjj.stripes === 0 ? "stripe" : "stripes"}` : nextBelt ? `Next: ${nextBelt} belt` : "Four stripes recorded; no next belt in this tracker.";
  const priorities = T.bjjLearningPriorities(state.bjj.skills, state.bjj.blackLotusSkillIds);
  const priorityContent = $("bjj-priorities");
  priorityContent.replaceChildren();
  if (!priorities.length) {
    const empty = node("div", "compact-panel bjj-priorities-empty");
    empty.append(node("p", "eyebrow", "Learning priorities"), node("p", "footnote", "No learning priorities yet."));
    priorityContent.append(empty);
  }
  else {
    const container = node("div", "compact-panel");
    const heading = node("p", "eyebrow", "Learning priorities");
    const list = node("ul", "bjj-priorities-list");
    for (const { skill } of priorities) {
      const item = node("li", "bjj-priority-card");
      const skillHead = node("div", "bjj-priority-heading");
      skillHead.append(node("strong", "", skill.name));
      if (state.bjj.blackLotusSkillIds.includes(skill.id)) skillHead.append(node("span", "bjj-lesson-tag", "Black Lotus"));
      item.append(skillHead);
      list.append(item);
    }
    container.append(heading, list);
    priorityContent.append(container);
  }
  const values = skill => columns.map(column => [column.key, column.key === "mastered" ? String(skill.mastered) : column.key === "confidence" ? T.bjjConfidence(skill) : skill[column.key]]);
  const visible = state.bjj.skills.filter(skill => values(skill).every(([key, value]) => {
    const filter = filters[key];
    if (!filter) return true;
    if (key === "positions") return filter === "none" ? value.length === 0 : value.includes(JSON.parse(filter));
    if (key === "confidence") return (value === null ? "not enough data" : `${value}%`).includes(filter);
    return key === "type" || options[key] ? String(value) === filter : value.toLocaleLowerCase().includes(filter);
  }));
  visible.sort((a, b) => {
    if (sort === "needsPractice") {
      if (isBjjPositionOnly(a) !== isBjjPositionOnly(b)) return isBjjPositionOnly(a) ? 1 : -1;
      const first = bjjMoveHistory(state.bjj, a.id), second = bjjMoveHistory(state.bjj, b.id);
      const order = compareBjjMoveActivity(first.lastActivity, state.bjj.blackLotusSkillIds.includes(a.id), second.lastActivity, state.bjj.blackLotusSkillIds.includes(b.id));
      return (direction === "ascending" ? order : -order) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
    }
    if (sort === "confidence") {
      const first = T.bjjConfidence(a), second = T.bjjConfidence(b);
      if (first === null || second === null) {
        if (first !== second) return first === null ? 1 : -1;
      } else if (first !== second) return direction === "ascending" ? first - second : second - first;
      return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
    }
    const label = skill => sort === "positions" ? skill.positions.join(", ") : options[sort] ? options[sort][String(skill[sort])] : skill[sort];
    const order = ["practice", "live"].includes(sort)
      ? Object.keys(options[sort]).indexOf(a[sort]) - Object.keys(options[sort]).indexOf(b[sort])
      : label(a).localeCompare(label(b), undefined, { sensitivity: "base" });
    return (direction === "ascending" ? order : -order) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  });
  $("bjj-count").textContent = `Showing ${visible.length} of ${state.bjj.skills.length} skills.`;
  for (const button of document.querySelectorAll("[data-bjj-sort]")) {
    const active = button.dataset.bjjSort === sort;
    const heading = button.closest("th");
    if (heading) heading.setAttribute("aria-sort", active ? direction : "none");
    else {
      button.setAttribute("aria-pressed", String(active));
      const label = button.dataset.bjjSort === "needsPractice" ? "Needs practice" : columns.find(column => column.key === button.dataset.bjjSort).label;
      button.setAttribute("aria-label", `${label}${active ? `, sorted ${direction}` : ""}`);
    }
    button.querySelector("span").textContent = active ? (direction === "ascending" ? " ↑" : " ↓") : "";
  }
  const list = $("bjj-list"), cards = $("bjj-cards");
  list.replaceChildren();
  cards.replaceChildren();
  if (!visible.length) {
    const message = state.bjj.skills.length ? "No skills match these filters." : "No skills yet. Add one to get started.";
    const row = node("tr"), cell = node("td", "build-empty", message);
    cell.colSpan = visibleColumns.length + 1;
    row.append(cell);
    list.append(row);
    cards.append(node("p", "build-empty", message));
  }
  for (const skill of visible) {
    const hasDetails = Boolean(skill.description.trim() || skill.link.trim());
    const row = node("tr", skill.mastered ? "bjj-mastered" : "");
    for (const column of visibleColumns) {
      const cell = node("td");
      cell.append(control(skill, column.key));
      row.append(cell);
    }
    const detailsCell = node("td");
    const detailsButton = node("button", `bjj-details-toggle${hasDetails ? "" : " bjj-details-empty"}`, `${expandedDetails.has(skill.id) ? "Hide details" : "Details"}${state.bjj.blackLotusSkillIds.includes(skill.id) ? " · Black Lotus" : ""}`);
    detailsButton.type = "button";
    detailsButton.setAttribute("aria-label", `Details for ${skill.name}`);
    detailsButton.setAttribute("aria-expanded", String(expandedDetails.has(skill.id)));
    detailsButton.addEventListener("click", () => {
      if (expandedDetails.has(skill.id)) expandedDetails.delete(skill.id); else expandedDetails.add(skill.id);
      render();
      const replacement = [...list.querySelectorAll(".bjj-details-toggle")].find(button => button.dataset.skillId === skill.id);
      if (replacement) replacement.focus();
    });
    detailsButton.dataset.skillId = skill.id;
    detailsCell.append(detailsButton);
    row.append(detailsCell);
    list.append(row);
    if (expandedDetails.has(skill.id)) {
      const detailRow = node("tr", "bjj-details-row");
      const detailCell = node("td");
      detailCell.colSpan = visibleColumns.length + 1;
      detailCell.append(detailsContent(skill));
      detailRow.append(detailCell);
      list.append(detailRow);
    }
    const card = node("details", skill.mastered ? "bjj-card bjj-mastered" : "bjj-card");
    card.open = expanded.has(skill.id);
    card.addEventListener("toggle", () => { if (card.open) expanded.add(skill.id); else expanded.delete(skill.id); });
    const summary = node("summary");
    summary.append(node("strong", "", skill.name), node("span", "", `${skill.mastered ? "Mastered" : skill.type}${state.bjj.blackLotusSkillIds.includes(skill.id) ? " · Black Lotus" : ""}`));
    const body = node("div", "bjj-card-body");
    for (const column of visibleColumns) {
      const wrapper = node("div");
      wrapper.append(node("label", "", column.label.toUpperCase()), control(skill, column.key));
      body.append(wrapper);
    }
    const details = node("details", `bjj-card-details${hasDetails ? "" : " bjj-details-empty"}`);
    details.open = expandedDetails.has(skill.id);
    details.append(node("summary", "", "Details"), detailsContent(skill));
    details.addEventListener("toggle", () => {
      if (!details.isConnected) return;
      if (details.open) expandedDetails.add(skill.id); else expandedDetails.delete(skill.id);
    });
    body.append(details);
    card.append(summary, body);
    cards.append(card);
  }
  journal.render();
}

function initControls() {
  addOptions($("bjj-belt"), Object.fromEntries(T.bjjBelts.map(belt => [belt, belt])));
  addOptions($("bjj-stripes"), Object.fromEntries([0, 1, 2, 3, 4].map(count => [count, String(count)])));
  for (const key of ["practice", "live", "preference", "mastered"]) addOptions($(`bjj-add-${key}`), options[key]);
  const row = node("tr");
  for (const column of columns) {
    if (visibleColumns.includes(column)) {
      const th = node("th");
      th.scope = "col";
      th.append(sortButton(column, "build-sort-button"));
      row.append(th);
    } else {
      $("bjj-secondary-sort").append(sortButton(column, ""));
    }
    $("bjj-card-sort").append(sortButton(column, ""));
    const label = node("label", "", column.label.toUpperCase());
    const input = node(column.key === "type" || column.key === "positions" || options[column.key] ? "select" : "input");
    if (options[column.key]) addOptions(input, { "": "All", ...options[column.key] });
    else if (column.key !== "type" && column.key !== "positions") { input.type = "text"; input.placeholder = column.key === "confidence" ? "Percent or not enough data" : "Search"; }
    input.setAttribute("aria-label", `Filter ${column.label}`);
    input.dataset.bjjFilter = column.key;
    input.addEventListener("input", () => {
      filters[column.key] = column.key === "type" || column.key === "positions" || options[column.key] ? input.value : input.value.trim().toLocaleLowerCase();
      render();
    });
    label.append(input);
    $("bjj-filters").append(label);
  }
  const practiceSort = { key: "needsPractice", label: "Needs practice" };
  $("bjj-secondary-sort").append(sortButton(practiceSort, ""));
  $("bjj-card-sort").append(sortButton(practiceSort, ""));
  const actions = node("th", "", "Details");
  actions.scope = "col";
  row.append(actions);
  $("bjj-head").append(row);
}

function sortButton(column, className) {
  const button = node("button", className, column.label);
  button.type = "button";
  button.dataset.bjjSort = column.key;
  button.append(node("span"));
  button.addEventListener("click", () => {
    if (sort === column.key) direction = direction === "ascending" ? "descending" : "ascending";
    else { sort = column.key; direction = "ascending"; }
    render();
  });
  return button;
}

let addType = "";
let addCustomType = false;
function resetAddType() {
  addType = "";
  addCustomType = false;
  const picker = typePicker("", "Type", (choice, current) => {
    addType = choice.type;
    addCustomType = choice.custom;
    current.querySelector("summary span").textContent = choice.custom ? "Custom type…" : choice.type;
    current.querySelector("summary").setAttribute("aria-label", `Type: ${choice.custom ? "Custom type" : choice.type}`);
    current.querySelector("summary").title = choice.custom ? "Custom type" : choice.type;
    $("bjj-custom-wrap").hidden = !choice.custom;
    $("bjj-custom-type").required = choice.custom;
    $("bjj-add-error").textContent = "";
  });
  $("bjj-type-container").replaceChildren(picker);
}

$("bjj-belt").addEventListener("change", event => { if (!save({ ...state.bjj, belt: event.target.value })) event.target.value = state.bjj.belt; });
$("bjj-stripes").addEventListener("change", event => { if (!save({ ...state.bjj, stripes: Number(event.target.value) })) event.target.value = String(state.bjj.stripes); });
$("bjj-clear").addEventListener("click", () => {
  for (const key of Object.keys(filters)) filters[key] = "";
  for (const input of document.querySelectorAll("[data-bjj-filter]")) input.value = "";
  render();
});
$("bjj-add").addEventListener("click", () => {
  $("bjj-add-form").reset();
  positionFields($("bjj-add-positions"), []);
  for (const [key, value] of Object.entries({ practice: "not_yet", live: "not_yet", preference: "low", mastered: "false" })) $(`bjj-add-${key}`).value = value;
  $("bjj-add-work-next").checked = false;
  resetAddType();
  $("bjj-custom-wrap").hidden = true;
  $("bjj-custom-type").required = false;
  $("bjj-add-error").textContent = "";
  $("bjj-add-dialog").showModal();
  $("bjj-name").focus();
});
$("bjj-add-close").addEventListener("click", () => $("bjj-add-dialog").close());
$("bjj-add-form").addEventListener("submit", event => {
  event.preventDefault();
  try {
    if (!addType && !addCustomType) {
      $("bjj-add-error").textContent = "Choose a skill type.";
      $("bjj-type-container").querySelector("summary").focus();
      return;
    }
    const type = addCustomType ? $("bjj-custom-type").value : addType;
    const skill = T.validateBjjSkill({ id: crypto.randomUUID(), name: $("bjj-name").value, type, positions: readPositions($("bjj-add-positions")), description: $("bjj-add-description").value, link: $("bjj-add-link").value.trim(), practice: $("bjj-add-practice").value, live: $("bjj-add-live").value, preference: $("bjj-add-preference").value, mastered: $("bjj-add-mastered").value === "true", workOnNext: $("bjj-add-work-next").checked });
    if (save({ ...state.bjj, skills: [...state.bjj.skills, skill] }, "bjj-add-error")) $("bjj-add-dialog").close();
  } catch (error) { $("bjj-add-error").textContent = error.message; }
});
$("bjj-positions-close").addEventListener("click", () => $("bjj-positions-dialog").close());
$("bjj-positions-form").addEventListener("submit", event => {
  event.preventDefault();
  const skill = state.bjj.skills.find(item => item.id === editingPositionsId);
  if (!skill) { $("bjj-positions-error").textContent = "Skill not found. Reload the page."; return; }
  if (update(skill, { positions: readPositions($("bjj-edit-positions")) }, "bjj-positions-error")) $("bjj-positions-dialog").close();
});
$("bjj-type-close").addEventListener("click", () => $("bjj-type-dialog").close());
$("bjj-type-form").addEventListener("submit", event => {
  event.preventDefault();
  const skill = state.bjj.skills.find(item => item.id === editingTypeId);
  if (!skill) { $("bjj-type-error").textContent = "Skill not found. Reload the page."; return; }
  if (update(skill, { type: $("bjj-type-custom").value }, "bjj-type-error")) $("bjj-type-dialog").close();
});
$("bjj-text-close").addEventListener("click", () => $("bjj-text-dialog").close());
$("bjj-text-form").addEventListener("submit", event => {
  event.preventDefault();
  const skill = state.bjj.skills.find(item => item.id === editingId);
  if (!skill) { $("bjj-text-error").textContent = "Skill not found. Reload the page."; return; }
  if (update(skill, { description: $("bjj-text").value }, "bjj-text-error")) $("bjj-text-dialog").close();
});
$("bjj-daily-skill-close").addEventListener("click", () => $("bjj-daily-skill-dialog").close());
$("bjj-daily-skill-form").addEventListener("submit", event => {
  event.preventDefault();
  const skill = state.bjj.skills.find(item => item.id === editingId);
  if (!skill) { $("bjj-daily-skill-error").textContent = "Skill not found. Reload the page."; return; }
  const changes = {};
  for (const control of $("bjj-daily-skill-form").querySelectorAll("input, select, textarea")) {
    const column = [...columns].find(c => c.key === control.dataset.bjjKey);
    if (column) {
      const value = control.type === "checkbox" ? control.checked : control.value;
      if (column.key === "positions") {
        changes.positions = [...$("bjj-daily-skill-form").querySelectorAll('input[type="checkbox"][data-bjj-key="positions"]:checked')].map(cb => cb.value);
      } else if (column.key === "mastered") {
        changes.mastered = value === "true";
      } else if (column.key !== "positions") {
        changes[column.key] = value;
      }
    }
  }
  if (update(skill, changes, "bjj-daily-skill-error")) $("bjj-daily-skill-dialog").close();
});
try {
  snapshot = trackerStorage.getItem(STORAGE_KEY);
  if (snapshot !== null) state = T.validateState(JSON.parse(snapshot));
} catch (error) {
  failed = true;
  notify(`Could not load saved data: ${error.message}. Your data has not been overwritten; import a backup in Administration.`, true);
}
initControls();
journal = mountBjjJournal(document, node, T, () => state.bjj, save);
render();
if (failed) {
  $("bjj-add").disabled = true;
  $("bjj-belt").disabled = true;
  $("bjj-stripes").disabled = true;
  for (const id of ["bjj-class-add", "bjj-roll-add", "bjj-review-open"]) $(id).disabled = true;
}

}
