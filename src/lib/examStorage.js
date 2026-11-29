import { DEFAULT_EXAM_DIFFICULTY } from "./examLevels";

// Lưu tiến trình bài Test và lịch sử bài đã làm trên thiết bị.
const PROGRESS_KEY = "wortkarte.exam.progress.v1";
const HISTORY_KEY = "wortkarte.exam.history.v1";
const MAX_HISTORY = 20;

export function emptyExamState() {
  return {
    taskAnswers: {},
    followUps: {},
    followUpAnswers: {},
    grades: {},
    answers: {},
    speaking: {},
  };
}

function plainObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

export function normalizeExamState(value) {
  const raw = plainObject(value) || {};
  const base = emptyExamState();
  for (const key of Object.keys(base)) {
    const item = plainObject(raw[key]);
    if (item) base[key] = item;
  }
  return base;
}

function normalizeExam(value) {
  const exam = plainObject(value);
  if (!exam || !Array.isArray(exam.sections) || !exam.sections.length) return null;
  if (!exam.levelId || typeof exam.levelId !== "string") return null;
  return exam;
}

function normalizeResult(value) {
  const result = plainObject(value);
  if (!result || !Array.isArray(result.sections) || !plainObject(result.evaluation)) return null;
  return result;
}

function parseStored(key, fallback) {
  try {
    const text = window.localStorage.getItem(key);
    if (!text) return fallback;
    const parsed = JSON.parse(text);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function createExamId() {
  return `exam-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function readExamProgress() {
  const raw = plainObject(parseStored(PROGRESS_KEY, null));
  if (!raw) return null;
  const exam = normalizeExam(raw.exam);
  const result = normalizeResult(raw.result);
  const levelId = typeof raw.levelId === "string" ? raw.levelId : exam?.levelId || result?.levelId || "";
  const maxIndex = exam ? Math.max(0, exam.sections.length - 1) : 0;
  const sectionIndex = Math.min(maxIndex, Math.max(0, Math.round(Number(raw.sectionIndex) || 0)));
  return {
    levelId,
    difficulty: typeof raw.difficulty === "string" ? raw.difficulty : DEFAULT_EXAM_DIFFICULTY,
    exam,
    sectionIndex,
    state: normalizeExamState(raw.state),
    result,
    generationInterrupted: raw.generationInterrupted === true,
    savedAt: Number(raw.savedAt) || 0,
  };
}

export function saveExamProgress(snapshot) {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function readExamHistory() {
  const raw = parseStored(HISTORY_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const entry = plainObject(item);
      const result = normalizeResult(entry?.result);
      if (!entry || !result || !entry.id) return null;
      return {
        id: String(entry.id),
        finishedAt: Number(entry.finishedAt) || 0,
        levelId: String(entry.levelId || result.levelId || ""),
        difficulty: String(entry.difficulty || result.difficulty || DEFAULT_EXAM_DIFFICULTY),
        passed: entry.passed === true,
        total: Number(entry.total) || 0,
        grammarCorrect: Number(entry.grammarCorrect) || 0,
        aiGenerated: entry.aiGenerated !== false,
        result,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.finishedAt - a.finishedAt)
    .slice(0, MAX_HISTORY);
}

export function saveExamHistory(history) {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(Array.isArray(history) ? history.slice(0, MAX_HISTORY) : []));
    return true;
  } catch {
    return false;
  }
}

export function addExamHistory(result) {
  const normalized = normalizeResult(result);
  if (!normalized) return readExamHistory();
  const entry = {
    id: String(result.id || createExamId()),
    finishedAt: Number(result.finishedAt) || Date.now(),
    levelId: String(result.levelId || ""),
    difficulty: String(result.difficulty || DEFAULT_EXAM_DIFFICULTY),
    passed: Boolean(result.evaluation?.passed),
    total: Number(result.evaluation?.total) || 0,
    grammarCorrect: Number(result.evaluation?.grammar?.correct) || 0,
    aiGenerated: true,
    result: normalized,
  };
  const history = [entry, ...readExamHistory().filter((item) => item.id !== entry.id)].slice(0, MAX_HISTORY);
  saveExamHistory(history);
  return history;
}

export function removeExamHistory(id) {
  const history = readExamHistory().filter((item) => item.id !== id);
  saveExamHistory(history);
  return history;
}
