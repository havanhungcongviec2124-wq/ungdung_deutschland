import { DEFAULT_AI_LEVEL } from "./aiSentence";
import { DEFAULT_EXAM_DIFFICULTY } from "./examLevels";

const PROGRESS_KEY = "wortkarte.cardTest.progress.v1";
const PREFS_KEY = "wortkarte.cardTest.preferences.v1";

export const CARD_TEST_STAGES = [
  { id: "review", label: "Nhớ nghĩa từ vựng", short: "Xem thẻ" },
  { id: "meaning", label: "Đức → Việt", short: "Đức → Việt" },
  { id: "grammar", label: "Grammatik", short: "Grammatik" },
  { id: "sentences", label: "Đặt câu với thẻ từ", short: "Đặt câu" },
  { id: "qa", label: "Hỏi – đáp cùng AI", short: "Hỏi – đáp" },
];

export const DEFAULT_CARD_TEST_COUNTS = {
  cardCount: 5,
  grammarCount: 5,
  questionCount: 5,
};

export function emptyCardTestProgress() {
  return {
    setup: {
      cardIds: [],
      count: 0,
      grammarCount: DEFAULT_CARD_TEST_COUNTS.grammarCount,
      questionCount: DEFAULT_CARD_TEST_COUNTS.questionCount,
      level: DEFAULT_AI_LEVEL,
      difficulty: DEFAULT_EXAM_DIFFICULTY,
    },
    cards: [],
    stage: 0,
    flipped: false,
    reviewIndex: 0,
    reviewAnswers: {},
    meaning: { index: 0, answers: {}, options: {} },
    grammar: {
      questions: [],
      index: 0,
      answers: {},
      generated: false,
      loading: false,
      aiGenerated: false,
      error: "",
    },
    sentences: { drafts: {}, grades: {}, submitted: false, loading: false, error: "" },
    qa: {
      questions: [],
      index: 0,
      answers: {},
      grades: {},
      generated: false,
      loading: false,
      gradingId: "",
      aiGenerated: false,
      error: "",
    },
    finished: false,
    savedAt: 0,
  };
}

function plainObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function asString(value, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function normalizeSetup(value) {
  const raw = plainObject(value) || {};
  return {
    cardIds: asArray(raw.cardIds).filter((id) => typeof id === "string"),
    count: Math.max(0, Math.round(asNumber(raw.count))),
    grammarCount: Math.min(25, Math.max(1, Math.round(asNumber(raw.grammarCount, 5)))),
    questionCount: Math.min(20, Math.max(1, Math.round(asNumber(raw.questionCount, 5)))),
    level: asString(raw.level, DEFAULT_AI_LEVEL),
    difficulty: asString(raw.difficulty, DEFAULT_EXAM_DIFFICULTY),
  };
}

function normalizeCard(value) {
  const raw = plainObject(value);
  if (!raw || !asString(raw.id)) return null;
  return {
    id: asString(raw.id),
    front: asString(raw.front),
    plural: asString(raw.plural),
    back: asString(raw.back),
    note: asString(raw.note),
    folder_id: asString(raw.folder_id),
  };
}

function normalizeDrafts(value) {
  const drafts = {};
  for (const [cardId, rows] of Object.entries(plainObject(value) || {})) {
    drafts[cardId] = asArray(rows)
      .map((row) => asString(row))
      .filter((row, index, list) => row.trim() || index === list.length - 1);
    if (!drafts[cardId].length) drafts[cardId] = [""];
  }
  return drafts;
}

function normalizeGrades(value) {
  const grades = {};
  for (const [key, rows] of Object.entries(plainObject(value) || {})) {
    grades[key] = asArray(rows)
      .map((row) => {
        const grade = plainObject(row);
        if (!grade) return null;
        return {
          sentence: asString(grade.sentence),
          score: asNumber(grade.score),
          maxScore: Math.max(1, asNumber(grade.maxScore, 10)),
          correct: grade.correct === true,
          corrected: asString(grade.corrected),
          explanation: asString(grade.explanation),
          tips: asArray(grade.tips).filter((tip) => typeof tip === "string"),
          source: asString(grade.source),
        };
      })
      .filter(Boolean);
  }
  return grades;
}

function normalizeMcqs(value) {
  return asArray(value)
    .map((raw, index) => {
      const question = plainObject(raw);
      if (!question || !asString(question.text)) return null;
      const options = asArray(question.options).filter((option) => typeof option === "string");
      if (!options.length) return null;
      return {
        id: asString(question.id, `g-${index + 1}`),
        text: asString(question.text),
        options,
        answer: asString(question.answer),
        explanation: asString(question.explanation),
      };
    })
    .filter(Boolean);
}

function normalizeQuestions(value) {
  return asArray(value)
    .map((raw, index) => {
      const question = plainObject(raw);
      if (!question || !asString(question.question)) return null;
      return {
        id: asString(question.id, `qa-${index + 1}`),
        cardId: asString(question.cardId),
        question: asString(question.question),
        translation: asString(question.translation),
        hint: asString(question.hint),
        expectedAnswer: asString(question.expectedAnswer),
      };
    })
    .filter(Boolean);
}

function normalizeAnswerMap(value) {
  const answers = {};
  for (const [key, answer] of Object.entries(plainObject(value) || {})) {
    if (typeof answer === "string" || typeof answer === "boolean") answers[key] = answer;
  }
  return answers;
}

export function normalizeCardTestProgress(value) {
  const base = emptyCardTestProgress();
  const raw = plainObject(value);
  if (!raw) return base;

  const setup = normalizeSetup(raw.setup);
  const cards = asArray(raw.cards).map(normalizeCard).filter(Boolean);
  const review = plainObject(raw.review);
  const meaning = plainObject(raw.meaning);
  const grammar = plainObject(raw.grammar);
  const sentences = plainObject(raw.sentences);
  const qa = plainObject(raw.qa);

  return {
    setup,
    cards,
    stage: Math.min(CARD_TEST_STAGES.length - 1, Math.max(0, Math.round(asNumber(raw.stage)))),
    flipped: raw.flipped === true,
    reviewIndex: Math.min(Math.max(0, cards.length - 1), Math.max(0, Math.round(asNumber(raw.reviewIndex)))),
    reviewAnswers: normalizeAnswerMap(raw.reviewAnswers),
    meaning: {
      index: Math.min(Math.max(0, cards.length - 1), Math.max(0, Math.round(asNumber(meaning?.index)))),
      answers: normalizeAnswerMap(meaning?.answers),
      options: Object.fromEntries(
        Object.entries(plainObject(meaning?.options) || {}).map(([key, rows]) => [
          key,
          asArray(rows).filter((option) => typeof option === "string"),
        ])
      ),
    },
    grammar: {
      questions: normalizeMcqs(grammar?.questions),
      index: Math.min(
        Math.max(0, asArray(grammar?.questions).length - 1),
        Math.max(0, Math.round(asNumber(grammar?.index)))
      ),
      answers: normalizeAnswerMap(grammar?.answers),
      generated: grammar?.generated === true,
      loading: false,
      aiGenerated: grammar?.aiGenerated === true,
      error: asString(grammar?.error),
    },
    sentences: {
      drafts: normalizeDrafts(sentences?.drafts),
      grades: normalizeGrades(sentences?.grades),
      submitted: sentences?.submitted === true,
      loading: false,
      error: asString(sentences?.error),
    },
    qa: {
      questions: normalizeQuestions(qa?.questions),
      index: Math.min(
        Math.max(0, asArray(qa?.questions).length - 1),
        Math.max(0, Math.round(asNumber(qa?.index)))
      ),
      answers: normalizeAnswerMap(qa?.answers),
      grades: normalizeGrades(qa?.grades),
      generated: qa?.generated === true,
      loading: false,
      gradingId: "",
      aiGenerated: qa?.aiGenerated === true,
      error: asString(qa?.error),
    },
    finished: raw.finished === true,
    savedAt: asNumber(raw.savedAt),
  };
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

export function readCardTestProgress() {
  const stored = parseStored(PROGRESS_KEY, null);
  if (!plainObject(stored)) return null;
  const progress = normalizeCardTestProgress(stored);
  return progress.cards.length ? progress : null;
}

export function saveCardTestProgress(progress) {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function clearCardTestProgress() {
  try {
    window.localStorage.removeItem(PROGRESS_KEY);
    return true;
  } catch {
    return false;
  }
}

export function readCardTestPreferences() {
  const raw = plainObject(parseStored(PREFS_KEY, null)) || {};
  return {
    cardCount: Math.min(
      Math.max(1, Math.round(asNumber(raw.cardCount, DEFAULT_CARD_TEST_COUNTS.cardCount))),
      50
    ),
    grammarCount: Math.min(25, Math.max(1, Math.round(asNumber(raw.grammarCount, DEFAULT_CARD_TEST_COUNTS.grammarCount)))),
    questionCount: Math.min(20, Math.max(1, Math.round(asNumber(raw.questionCount, DEFAULT_CARD_TEST_COUNTS.questionCount)))),
    level: asString(raw.level, DEFAULT_AI_LEVEL),
    difficulty: asString(raw.difficulty, DEFAULT_EXAM_DIFFICULTY),
  };
}

export function saveCardTestPreferences(preferences) {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify({
      cardCount: preferences?.cardCount,
      grammarCount: preferences?.grammarCount,
      questionCount: preferences?.questionCount,
      level: preferences?.level,
      difficulty: preferences?.difficulty,
    }));
    return true;
  } catch {
    return false;
  }
}
