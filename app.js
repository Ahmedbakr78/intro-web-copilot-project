"use strict";

/**
 * TaskFlow
 * A tiny to-do app: pure logic first, DOM wiring second.
 *
 * The pure functions are exported for the Node test suite (tests.js), while the
 * DOM setup only runs in a browser, guarded by `typeof document`.
 */

const STORAGE_KEY = "taskflow.tasks.v1";
const PRIORITIES = ["low", "medium", "high"];

/* ------------------------------- Pure logic ------------------------------- */

/**
 * Checks a raw input value and returns a normalised title plus an error.
 * @param {string} rawTitle
 * @returns {{ valid: boolean, title: string, error: string }}
 */
function validateTaskTitle(rawTitle) {
  const title = String(rawTitle ?? "").trim();

  if (title.length === 0) {
    return { valid: false, title, error: "Please enter a task before adding it." };
  }
  if (title.length < 3) {
    return { valid: false, title, error: "A task needs at least 3 characters." };
  }
  if (title.length > 80) {
    return { valid: false, title, error: "Keep tasks to 80 characters or fewer." };
  }
  return { valid: true, title, error: "" };
}

/**
 * Builds a task object. The optional `options` argument keeps the function
 * deterministic in tests (fixed id and timestamp).
 * @param {string} title
 * @param {"low"|"medium"|"high"} priority
 * @param {{ id?: string, now?: number }} [options]
 */
function createTask(title, priority = "medium", options = {}) {
  const now = options.now ?? Date.now();
  const id = options.id ?? `task-${now}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    title: String(title).trim(),
    priority: PRIORITIES.includes(priority) ? priority : "medium",
    completed: false,
    createdAt: now,
  };
}

/**
 * Returns a new array with only the tasks matching the filter.
 * @param {Array} tasks
 * @param {"all"|"active"|"completed"} filter
 */
function filterTasks(tasks, filter = "all") {
  if (filter === "active") return tasks.filter((task) => !task.completed);
  if (filter === "completed") return tasks.filter((task) => task.completed);
  return tasks.slice();
}

/** Flips `completed` on the matching task without mutating the original list. */
function toggleTask(tasks, id) {
  return tasks.map((task) =>
    task.id === id ? { ...task, completed: !task.completed } : task
  );
}

/** Returns a new list without the task that matches `id`. */
function removeTask(tasks, id) {
  return tasks.filter((task) => task.id !== id);
}

/** Counts totals for the summary line. */
function summarize(tasks) {
  const total = tasks.length;
  const done = tasks.filter((task) => task.completed).length;
  return { total, done, remaining: total - done };
}

/** Shape check for data coming back from localStorage. */
function isTask(value) {
  return Boolean(
    value &&
      typeof value === "object" &&
      typeof value.id === "string" &&
      typeof value.title === "string" &&
      value.title.trim().length > 0 &&
      PRIORITIES.includes(value.priority) &&
      typeof value.completed === "boolean" &&
      Number.isFinite(value.createdAt)
  );
}

/* ------------------------------- Persistence ------------------------------ */

/** localStorage can be missing (tests) or throw (privacy modes). */
function getStorage() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function loadTasks(storage = getStorage()) {
  if (!storage) return [];

  try {
    const raw = storage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isTask) : [];
  } catch (error) {
    console.warn("TaskFlow: could not read saved tasks.", error);
    return [];
  }
}

function saveTasks(tasks, storage = getStorage()) {
  if (!storage) return false;

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch (error) {
    console.warn("TaskFlow: could not save tasks.", error);
    return false;
  }
}

/* -------------------------------- DOM wiring ------------------------------- */

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function initApp() {
  const form = document.getElementById("task-form");
  const titleInput = document.getElementById("task-title");
  const titleError = document.getElementById("title-error");
  const prioritySelect = document.getElementById("task-priority");
  const taskList = document.getElementById("task-list");
  const taskTemplate = document.getElementById("task-template");
  const emptyState = document.getElementById("empty-state");
  const taskSummary = document.getElementById("task-summary");
  const filters = document.querySelector(".filters");
  const clearCompleted = document.getElementById("clear-completed");
  const year = document.getElementById("year");

  if (!form || !taskList || !taskTemplate) return;

  const state = {
    tasks: loadTasks(),
    filter: "all",
  };

  function persist() {
    saveTasks(state.tasks);
  }

  function showError(message) {
    titleError.textContent = message;
    titleInput.setAttribute("aria-invalid", "true");
  }

  function clearError() {
    titleError.textContent = "";
    titleInput.removeAttribute("aria-invalid");
  }

  function buildTaskNode(task) {
    const node = taskTemplate.content.firstElementChild.cloneNode(true);
    node.dataset.id = task.id;
    node.dataset.priority = task.priority;
    node.classList.toggle("is-complete", task.completed);

    const toggle = node.querySelector(".task-toggle");
    toggle.checked = task.completed;
    toggle.setAttribute(
      "aria-label",
      `Mark "${task.title}" as ${task.completed ? "not done" : "done"}`
    );

    node.querySelector(".task-title").textContent = task.title;
    node.querySelector(".task-priority").textContent = task.priority;

    const date = node.querySelector(".task-date");
    date.dateTime = new Date(task.createdAt).toISOString();
    date.textContent = formatDate(task.createdAt);

    node
      .querySelector(".task-delete")
      .setAttribute("aria-label", `Delete "${task.title}"`);

    return node;
  }

  function render() {
    taskList.replaceChildren();

    const visible = filterTasks(state.tasks, state.filter);
    for (const task of visible) {
      taskList.append(buildTaskNode(task));
    }

    emptyState.hidden = visible.length > 0;
    if (visible.length === 0) {
      emptyState.textContent =
        state.tasks.length === 0
          ? "Nothing here yet. Add your first task above."
          : `No ${state.filter} tasks right now.`;
    }

    const { total, done, remaining } = summarize(state.tasks);
    taskSummary.textContent =
      total === 0 ? "No tasks yet." : `${remaining} open · ${done} done · ${total} total`;
    clearCompleted.disabled = done === 0;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const result = validateTaskTitle(titleInput.value);
    if (!result.valid) {
      showError(result.error);
      titleInput.focus();
      return;
    }

    clearError();
    state.tasks = [createTask(result.title, prioritySelect.value), ...state.tasks];
    persist();
    form.reset();
    prioritySelect.value = "medium";
    titleInput.focus();
    render();
  });

  titleInput.addEventListener("input", () => {
    if (titleError.textContent) clearError();
  });

  taskList.addEventListener("change", (event) => {
    const toggle = event.target.closest(".task-toggle");
    if (!toggle) return;

    const item = toggle.closest(".task-item");
    state.tasks = toggleTask(state.tasks, item.dataset.id);
    persist();
    render();
  });

  taskList.addEventListener("click", (event) => {
    const button = event.target.closest(".task-delete");
    if (!button) return;

    const item = button.closest(".task-item");
    state.tasks = removeTask(state.tasks, item.dataset.id);
    persist();
    render();
  });

  filters.addEventListener("click", (event) => {
    const button = event.target.closest(".filter");
    if (!button) return;

    state.filter = button.dataset.filter;
    for (const chip of filters.querySelectorAll(".filter")) {
      const active = chip === button;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", String(active));
    }
    render();
  });

  clearCompleted.addEventListener("click", () => {
    state.tasks = state.tasks.filter((task) => !task.completed);
    persist();
    render();
  });

  if (year) year.textContent = String(new Date().getFullYear());

  render();
}

// The script is loaded at the end of <body>, so the DOM is already parsed.
if (typeof document !== "undefined") {
  initApp();
}

// Node test suite support (browser has no `module`).
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    STORAGE_KEY,
    PRIORITIES,
    validateTaskTitle,
    createTask,
    filterTasks,
    toggleTask,
    removeTask,
    summarize,
    isTask,
    loadTasks,
    saveTasks,
  };
}
