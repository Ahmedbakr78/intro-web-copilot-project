"use strict";

/**
 * Tiny dependency-free test runner for the pure logic in app.js.
 * Run with: node tests.js
 */

const assert = require("node:assert/strict");
const {
  validateTaskTitle,
  createTask,
  filterTasks,
  toggleTask,
  removeTask,
  summarize,
  isTask,
  loadTasks,
  saveTasks,
} = require("./app.js");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL  ${name}`);
    console.error(`      ${error.message}`);
  }
}

/* ----------------------------- Validation ------------------------------ */

test("validateTaskTitle rejects an empty title", () => {
  const result = validateTaskTitle("   ");
  assert.equal(result.valid, false);
  assert.match(result.error, /enter a task/i);
});

test("validateTaskTitle rejects titles that are too short", () => {
  const result = validateTaskTitle("ok");
  assert.equal(result.valid, false);
  assert.match(result.error, /3 characters/i);
});

test("validateTaskTitle trims and accepts a good title", () => {
  const result = validateTaskTitle("  Review media queries  ");
  assert.equal(result.valid, true);
  assert.equal(result.title, "Review media queries");
  assert.equal(result.error, "");
});

test("validateTaskTitle rejects titles over 80 characters", () => {
  assert.equal(validateTaskTitle("x".repeat(81)).valid, false);
});

/* ----------------------------- Task creation ---------------------------- */

test("createTask builds a normalised task", () => {
  const task = createTask("Write tests", "high", { id: "t1", now: 1000 });
  assert.deepEqual(task, {
    id: "t1",
    title: "Write tests",
    priority: "high",
    completed: false,
    createdAt: 1000,
  });
});

test("createTask falls back to medium for unknown priorities", () => {
  const task = createTask("Anything", "urgent", { id: "t2", now: 1 });
  assert.equal(task.priority, "medium");
});

test("createTask generates unique ids by default", () => {
  const a = createTask("One", "low", { now: 1 });
  const b = createTask("Two", "low", { now: 1 });
  assert.notEqual(a.id, b.id);
});

/* -------------------------------- Filtering ----------------------------- */

test("filterTasks returns the right slice for each filter", () => {
  const tasks = [
    { ...createTask("One", "low", { id: "a", now: 1 }), completed: true },
    createTask("Two", "low", { id: "b", now: 2 }),
  ];

  assert.equal(filterTasks(tasks, "all").length, 2);
  assert.deepEqual(filterTasks(tasks, "active").map((t) => t.id), ["b"]);
  assert.deepEqual(filterTasks(tasks, "completed").map((t) => t.id), ["a"]);
});

test("filterTasks does not mutate the original list", () => {
  const tasks = [createTask("One", "low", { id: "a", now: 1 })];
  const copy = filterTasks(tasks, "all");
  copy.pop();
  assert.equal(tasks.length, 1);
});

/* --------------------------- Toggle and remove -------------------------- */

test("toggleTask flips only the matching task", () => {
  const tasks = [
    createTask("One", "low", { id: "a", now: 1 }),
    createTask("Two", "low", { id: "b", now: 2 }),
  ];

  const next = toggleTask(tasks, "a");
  assert.equal(next[0].completed, true);
  assert.equal(next[1].completed, false);
  assert.equal(tasks[0].completed, false, "original list should be untouched");
});

test("removeTask drops the matching task", () => {
  const tasks = [
    createTask("One", "low", { id: "a", now: 1 }),
    createTask("Two", "low", { id: "b", now: 2 }),
  ];

  assert.deepEqual(removeTask(tasks, "a").map((t) => t.id), ["b"]);
});

/* -------------------------------- Summary ------------------------------- */

test("summarize counts totals, done and remaining", () => {
  const tasks = [
    { ...createTask("One", "low", { id: "a", now: 1 }), completed: true },
    createTask("Two", "low", { id: "b", now: 2 }),
    createTask("Three", "low", { id: "c", now: 3 }),
  ];

  assert.deepEqual(summarize(tasks), { total: 3, done: 1, remaining: 2 });
});

/* ------------------------------ Persistence ----------------------------- */

function createStorageStub() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
  };
}

test("saveTasks and loadTasks round-trip through storage", () => {
  const storage = createStorageStub();
  const tasks = [createTask("Persist me", "high", { id: "p1", now: 5 })];

  assert.equal(saveTasks(tasks, storage), true);
  assert.deepEqual(loadTasks(storage), tasks);
});

test("loadTasks ignores corrupt storage", () => {
  const storage = { getItem: () => "{not json", setItem: () => {} };
  const warn = console.warn;
  console.warn = () => {}; // expected warning from the guard
  try {
    assert.deepEqual(loadTasks(storage), []);
  } finally {
    console.warn = warn;
  }
});

test("loadTasks drops entries that do not look like tasks", () => {
  const storage = createStorageStub();
  storage.setItem(
    "taskflow.tasks.v1",
    JSON.stringify([
      createTask("Keep me", "low", { id: "keep", now: 1 }),
      { id: 42, title: "Nope" },
      null,
    ])
  );

  const tasks = loadTasks(storage);
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].id, "keep");
});

test("isTask accepts a real task and rejects junk", () => {
  assert.equal(isTask(createTask("Fine", "medium", { id: "x", now: 1 })), true);
  assert.equal(isTask({}), false);
  assert.equal(isTask(null), false);
});

/* -------------------------------- Report -------------------------------- */

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;
