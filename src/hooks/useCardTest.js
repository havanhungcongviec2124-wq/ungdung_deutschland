import { useEffect, useMemo, useRef, useState } from "react";
import {
  checkAnswer,
  normalizeAiLevel,
  readSavedAiLevel,
  requestQuestionPrompt,
  saveAiLevel,
} from "../lib/aiSentence";
import { generateExamSection, gradeExamItems } from "../lib/aiExam";
import { DEFAULT_EXAM_DIFFICULTY } from "../lib/examLevels";
import { isMeaninglessInput } from "../lib/textQuality";
import {
  CARD_TEST_STAGES,
  clearCardTestProgress,
  emptyCardTestProgress,
  readCardTestPreferences,
  readCardTestProgress,
  saveCardTestPreferences,
  saveCardTestProgress,
} from "../lib/cardTestStorage";
import {
  buildMeaningOptions,
  localAnswerGrade,
  localGrammarQuestions,
  localQuestion,
  localSentenceGrade,
  summarizeCardTest,
} from "../lib/cardTestHelpers";

function clampNumber(value, min, max, fallback) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function uniqueCards(cards) {
  return [...new Map(cards.filter(Boolean).map((card) => [card.id, card])).values()];
}

function normalizeAiGrade(grade, item, source = "ai") {
  return {
    sentence: item.answer,
    score: clampNumber(grade.score, 0, item.maxScore, 0),
    maxScore: item.maxScore,
    correct: grade.correct === true,
    corrected: String(grade.corrected || (grade.correct ? item.answer : "")).trim(),
    explanation: String(grade.explanation || "Theo dõi nhận xét của AI để sửa câu của bạn.").trim(),
    tips: Array.isArray(grade.tips) ? grade.tips.filter((tip) => typeof tip === "string") : [],
    source,
  };
}

export function useCardTest({ library, toast, setModal, setView }) {
  const initialPreferences = useMemo(readCardTestPreferences, []);
  const [progress, setProgress] = useState(() => readCardTestProgress() || emptyCardTestProgress());
  const progressRef = useRef(progress);
  const busyRef = useRef({ grammar: false, qa: false, sentences: false, answerId: "" });

  const [sourceCards, setSourceCards] = useState([]);
  const [cardCountInput, setCardCountInput] = useState(String(initialPreferences.cardCount));
  const [grammarCountInput, setGrammarCountInput] = useState(String(initialPreferences.grammarCount));
  const [questionCountInput, setQuestionCountInput] = useState(String(initialPreferences.questionCount));
  const [level, setLevelState] = useState(
    normalizeAiLevel(initialPreferences.level || readSavedAiLevel())
  );
  const [difficulty, setDifficultyState] = useState(
    ["easy", "medium", "hard", "expert"].includes(initialPreferences.difficulty)
      ? initialPreferences.difficulty
      : DEFAULT_EXAM_DIFFICULTY
  );
  const [selectedIds, setSelectedIds] = useState([]);

  const preferenceCardCount = clampNumber(cardCountInput, 1, 50, initialPreferences.cardCount);
  const grammarCountValue = clampNumber(grammarCountInput, 1, 25, initialPreferences.grammarCount);
  const questionCountValue = clampNumber(questionCountInput, 1, 20, initialPreferences.questionCount);
  const parsedCardCount = Number(cardCountInput);
  const cardCountInvalid =
    !Number.isInteger(parsedCardCount) || parsedCardCount < 1 || parsedCardCount > sourceCards.length;
  const cardCountValue = Math.min(
    sourceCards.length || preferenceCardCount,
    Math.max(1, Number.isInteger(parsedCardCount) ? parsedCardCount : preferenceCardCount)
  );
  const selectionValid =
    !cardCountInvalid && selectedIds.length === cardCountValue && cardCountValue <= sourceCards.length;

  const summary = useMemo(() => summarizeCardTest(progress), [progress]);
  const hasSavedProgress = progress.cards.length > 0;

  // Lưu ngay trên từng thay đổi để tải lại trang không mất câu đang gõ hay đáp án vừa chọn.
  function applyUpdate(updater) {
    const current = progressRef.current;
    const next = typeof updater === "function" ? updater(current) : { ...current, ...updater };
    progressRef.current = next;
    setProgress(next);
    if (next.cards.length) saveCardTestProgress({ ...next, savedAt: Date.now() });
    return next;
  }

  useEffect(() => {
    saveAiLevel(level);
  }, [level]);

  useEffect(() => {
    saveCardTestPreferences({
      cardCount: preferenceCardCount,
      grammarCount: grammarCountValue,
      questionCount: questionCountValue,
      level,
      difficulty,
    });
  }, [preferenceCardCount, grammarCountValue, questionCountValue, level, difficulty]);

  function openSetup(list = library.cards, suggestedCount) {
    const cards = Array.isArray(list) ? list : library.cards;
    if (!cards.length) {
      toast("Thư mục này chưa có thẻ từ.");
      return;
    }
    setSourceCards(cards);
    const suggested = clampNumber(
      suggestedCount,
      1,
      cards.length,
      Math.min(cards.length, preferenceCardCount)
    );
    setCardCountInput(String(suggested));
    setSelectedIds([]);
    setModal("card-test-setup");
  }

  function setCardCount(value) {
    setCardCountInput(value);
    const parsed = Number(value);
    if (Number.isInteger(parsed) && parsed >= 1) {
      setSelectedIds((previous) => previous.slice(0, parsed));
    }
  }

  function toggleCard(cardId) {
    if (selectedIds.includes(cardId)) {
      setSelectedIds((previous) => previous.filter((id) => id !== cardId));
      return;
    }
    if (selectedIds.length >= cardCountValue) {
      toast(`Bạn chỉ được chọn đúng ${cardCountValue} thẻ. Bỏ chọn thẻ khác trước khi thêm thẻ mới.`);
      return;
    }
    setSelectedIds((previous) => [...previous, cardId]);
  }

  function selectQuickCards() {
    const count = Math.min(cardCountValue, sourceCards.length);
    setSelectedIds(sourceCards.slice(0, count).map((card) => card.id));
  }

  function setLevel(value) {
    setLevelState(normalizeAiLevel(value));
  }

  function setDifficulty(value) {
    setDifficultyState(
      ["easy", "medium", "hard", "expert"].includes(value) ? value : DEFAULT_EXAM_DIFFICULTY
    );
  }

  function startCardTest() {
    if (cardCountInvalid) {
      toast(`Nhập số thẻ từ 1 đến ${sourceCards.length}.`);
      return;
    }
    const parsedGrammarCount = Number(grammarCountInput);
    const parsedQuestionCount = Number(questionCountInput);
    if (
      !Number.isInteger(parsedGrammarCount) ||
      parsedGrammarCount < 1 ||
      parsedGrammarCount > 25
    ) {
      toast("Số câu Grammatik phải từ 1 đến 25.");
      return;
    }
    if (
      !Number.isInteger(parsedQuestionCount) ||
      parsedQuestionCount < 1 ||
      parsedQuestionCount > 20
    ) {
      toast("Số câu hỏi đáp phải từ 1 đến 20.");
      return;
    }
    if (!selectionValid) {
      toast(`Hãy chọn đúng ${cardCountValue} thẻ trong danh sách.`);
      return;
    }

    const byId = new Map(sourceCards.map((card) => [card.id, card]));
    const cards = selectedIds.map((id) => byId.get(id)).filter(Boolean);
    if (cards.length !== cardCountValue) {
      toast("Một số thẻ đã chọn không còn trong thư mục. Hãy chọn lại.");
      return;
    }

    const pool = uniqueCards([...cards, ...library.cards]);
    const options = Object.fromEntries(
      cards.map((card) => [card.id, buildMeaningOptions(card, pool)])
    );
    const drafts = Object.fromEntries(cards.map((card) => [card.id, [""]]));
    const base = emptyCardTestProgress();
    const next = {
      ...base,
      setup: {
        cardIds: cards.map((card) => card.id),
        count: cardCountValue,
        grammarCount: grammarCountValue,
        questionCount: questionCountValue,
        level,
        difficulty,
      },
      cards,
      meaning: { ...base.meaning, options },
      sentences: { ...base.sentences, drafts },
      savedAt: Date.now(),
    };
    progressRef.current = next;
    setProgress(next);
    saveCardTestProgress(next);
    setModal("");
    setView("card-test");
  }

  function resumeCardTest() {
    if (!progressRef.current.cards.length) {
      toast("Chưa có bài kiểm tra thẻ từ nào để tiếp tục.");
      return;
    }
    setModal("");
    setView("card-test");
  }

  function restartCardTest() {
    const previousCount = progressRef.current.setup.count || preferenceCardCount;
    clearCardTestProgress();
    const base = emptyCardTestProgress();
    progressRef.current = base;
    setProgress(base);
    openSetup(library.cards, previousCount);
  }

  function exitCardTest() {
    setView("cards");
  }

  function goToStage(index) {
    if (progressRef.current.finished) return;
    const nextStage = Math.min(CARD_TEST_STAGES.length - 1, Math.max(0, Math.round(index)));
    applyUpdate((current) => ({ ...current, stage: nextStage }));
  }

  // ---------- Phần 1: xem thẻ để nhớ nghĩa ----------
  function setReviewFlipped(value) {
    applyUpdate((current) => ({ ...current, flipped: Boolean(value) }));
  }

  function goToReviewIndex(index) {
    const total = progressRef.current.cards.length;
    if (!total) return;
    applyUpdate((current) => ({
      ...current,
      reviewIndex: Math.min(total - 1, Math.max(0, Math.round(index))),
      flipped: false,
    }));
  }

  function answerReview(known) {
    const current = progressRef.current;
    const card = current.cards[current.reviewIndex];
    if (!card) return;
    const reviewAnswers = { ...current.reviewAnswers, [card.id]: Boolean(known) };
    if (current.reviewIndex < current.cards.length - 1) {
      applyUpdate({
        reviewAnswers,
        reviewIndex: current.reviewIndex + 1,
        flipped: false,
      });
      return;
    }
    applyUpdate({ reviewAnswers, flipped: false, stage: 1 });
  }

  // ---------- Phần 2: trắc nghiệm Đức → Việt ----------
  function chooseMeaningAnswer(option) {
    const current = progressRef.current;
    const card = current.cards[current.meaning.index];
    if (!card || current.meaning.answers[card.id] !== undefined) return;
    applyUpdate((previous) => ({
      ...previous,
      meaning: {
        ...previous.meaning,
        answers: { ...previous.meaning.answers, [card.id]: option },
      },
    }));
  }

  function goToMeaningIndex(index) {
    const total = progressRef.current.cards.length;
    if (!total) return;
    applyUpdate((current) => ({
      ...current,
      meaning: {
        ...current.meaning,
        index: Math.min(total - 1, Math.max(0, Math.round(index))),
      },
    }));
  }

  function nextMeaning() {
    const current = progressRef.current;
    if (current.meaning.index < current.cards.length - 1) {
      applyUpdate((previous) => ({
        ...previous,
        meaning: { ...previous.meaning, index: previous.meaning.index + 1 },
      }));
      return;
    }
    applyUpdate({ stage: 2 });
  }

  // ---------- Phần 3: Grammatik theo trình độ ----------
  async function generateGrammar() {
    const current = progressRef.current;
    if (current.grammar.generated || current.grammar.questions.length || busyRef.current.grammar) return;
    busyRef.current.grammar = true;
    applyUpdate((previous) => ({
      ...previous,
      grammar: { ...previous.grammar, loading: true, error: "" },
    }));

    const { level: testLevel, difficulty: testDifficulty, grammarCount: count } = current.setup;
    const bankQuestions = localGrammarQuestions(testLevel, count);
    let questions = bankQuestions;
    let aiGenerated = false;
    let errorMessage = "";

    try {
      const generated = await generateExamSection(testLevel, {
        section: "grammar",
        count,
        difficulty: testDifficulty,
        seed: `cardtest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        samples: bankQuestions.slice(0, 3).map((question) => ({
          text: question.text,
          options: question.options,
          answer: question.answer,
        })),
      });
      const fresh = (generated.questions || [])
        .filter(
          (question) =>
            question?.text &&
            Array.isArray(question.options) &&
            question.options.length === 4 &&
            question.options.includes(question.answer)
        )
        .slice(0, count)
        .map((question, index) => ({ ...question, id: `ai-g-${index + 1}` }));
      if (fresh.length) {
        const seen = new Set(fresh.map((question) => question.text));
        questions = [
          ...fresh,
          ...bankQuestions.filter((question) => !seen.has(question.text)),
        ].slice(0, count);
        aiGenerated = true;
      }
    } catch (error) {
      errorMessage = error?.message || "AI chưa tạo được đề Grammatik.";
    }

    busyRef.current.grammar = false;
    applyUpdate((previous) => ({
      ...previous,
      grammar: {
        ...previous.grammar,
        questions,
        generated: true,
        loading: false,
        aiGenerated,
        error: errorMessage
          ? `AI chưa dùng được: ${errorMessage} Bài này dùng ngân hàng đề có sẵn.`
          : "",
      },
    }));
  }

  function chooseGrammarAnswer(option) {
    const current = progressRef.current;
    const question = current.grammar.questions[current.grammar.index];
    if (!question || current.grammar.answers[question.id] !== undefined) return;
    applyUpdate((previous) => ({
      ...previous,
      grammar: {
        ...previous.grammar,
        answers: { ...previous.grammar.answers, [question.id]: option },
      },
    }));
  }

  function goToGrammarIndex(index) {
    const total = progressRef.current.grammar.questions.length;
    if (!total) return;
    applyUpdate((current) => ({
      ...current,
      grammar: {
        ...current.grammar,
        index: Math.min(total - 1, Math.max(0, Math.round(index))),
      },
    }));
  }

  function nextGrammar() {
    const current = progressRef.current;
    if (current.grammar.index < current.grammar.questions.length - 1) {
      applyUpdate((previous) => ({
        ...previous,
        grammar: {
          ...previous.grammar,
          index: previous.grammar.index + 1,
        },
      }));
      return;
    }
    applyUpdate({ stage: 3 });
  }

  // ---------- Phần 4: đặt câu với từ đã chọn ----------
  function updateSentenceDraft(cardId, index, value) {
    applyUpdate((current) => {
      const rows = [...(current.sentences.drafts[cardId] || [""])];
      rows[index] = value;
      return {
        ...current,
        sentences: {
          ...current.sentences,
          drafts: { ...current.sentences.drafts, [cardId]: rows },
        },
      };
    });
  }

  function addSentenceDraft(cardId) {
    applyUpdate((current) => {
      const rows = [...(current.sentences.drafts[cardId] || [""]), ""];
      return {
        ...current,
        sentences: {
          ...current.sentences,
          drafts: { ...current.sentences.drafts, [cardId]: rows },
        },
      };
    });
  }

  function removeSentenceDraft(cardId, index) {
    applyUpdate((current) => {
      const rows = [...(current.sentences.drafts[cardId] || [""])];
      if (rows.length <= 1) return current;
      rows.splice(index, 1);
      const grades = [...(current.sentences.grades[cardId] || [])];
      if (grades.length > 1) grades.splice(index, 1);
      return {
        ...current,
        sentences: {
          ...current.sentences,
          drafts: { ...current.sentences.drafts, [cardId]: rows },
          grades: { ...current.sentences.grades, [cardId]: grades },
        },
      };
    });
  }

  async function gradeSentences() {
    if (busyRef.current.sentences) return;
    const current = progressRef.current;
    const slots = {};
    const items = [];

    current.cards.forEach((card) => {
      const rows = current.sentences.drafts[card.id] || [];
      slots[card.id] = rows.map(() => null);
      rows.forEach((row, index) => {
        const answer = String(row || "").trim();
        if (!answer) return;
        const item = {
          id: `${card.id}:${index}`,
          cardId: card.id,
          index,
          taskType: "cards",
          prompt: `Đặt câu tiếng Đức với từ „${card.front}"${
            card.plural ? ` / ${card.plural}` : ""
          } (${card.back}).`,
          hints: [`Từ bắt buộc: ${card.front}`, `Nghĩa: ${card.back}`, `Trình độ: ${current.setup.level}`],
          answer,
          maxScore: 10,
        };
        slots[card.id][index] = item;
        items.push(item);
      });
    });

    if (!items.length) {
      toast("Hãy viết ít nhất một câu trước khi gửi AI chấm điểm.");
      return;
    }

    busyRef.current.sentences = true;
    applyUpdate((previous) => ({
      ...previous,
      sentences: { ...previous.sentences, loading: true, error: "" },
    }));

    const graded = {};
    let errorMessage = "";
    for (let offset = 0; offset < items.length; offset += 4) {
      const chunk = items.slice(offset, offset + 4);
      try {
        const grades = await gradeExamItems(current.setup.level, chunk, current.setup.difficulty);
        grades.forEach((grade) => {
          const item = chunk.find((candidate) => candidate.id === grade.id);
          if (item) graded[item.id] = normalizeAiGrade(grade, item);
        });
      } catch (error) {
        errorMessage = error?.message || "AI chưa chấm được câu của bạn.";
        chunk.forEach((item) => {
          const card = current.cards.find((candidate) => candidate.id === item.cardId);
          graded[item.id] = localSentenceGrade(card, item.answer);
        });
      }
    }

    const gradesByCard = {};
    current.cards.forEach((card) => {
      gradesByCard[card.id] = slots[card.id]
        .map((item) => {
          if (!item) return null;
          const cardForGrade = current.cards.find((candidate) => candidate.id === item.cardId);
          return graded[item.id] || localSentenceGrade(cardForGrade, item.answer);
        })
        .filter(Boolean);
    });

    busyRef.current.sentences = false;
    applyUpdate((previous) => ({
      ...previous,
      sentences: {
        ...previous.sentences,
        grades: gradesByCard,
        submitted: true,
        loading: false,
        error: errorMessage
          ? `AI chưa chấm được: ${errorMessage} Mình đã chấm câu bằng nhận xét có sẵn để bạn tiếp tục.`
          : "",
      },
    }));
  }

  // ---------- Phần 5: AI hỏi, bạn trả lời ----------
  async function generateQuestions() {
    const current = progressRef.current;
    if (current.qa.generated || current.qa.questions.length || busyRef.current.qa) return;
    busyRef.current.qa = true;
    applyUpdate((previous) => ({
      ...previous,
      qa: { ...previous.qa, loading: true, error: "" },
    }));

    const count = current.setup.questionCount;
    const cards = current.cards;
    const questions = [];
    let aiGenerated = false;
    let errorMessage = "";

    for (let index = 0; index < count; index += 1) {
      const card = cards[index % cards.length];
      try {
        const prompt = await requestQuestionPrompt(
          card,
          current.setup.level,
          current.setup.difficulty
        );
        questions.push({
          id: `qa-${index + 1}`,
          cardId: card.id,
          question: prompt.question,
          translation: prompt.translation,
          hint: prompt.hint,
          expectedAnswer: prompt.expectedAnswer,
        });
        aiGenerated = true;
      } catch (error) {
        questions.push(localQuestion(card, index));
        errorMessage = error?.message || "AI chưa tạo được câu hỏi.";
      }
    }

    busyRef.current.qa = false;
    applyUpdate((previous) => ({
      ...previous,
      qa: {
        ...previous.qa,
        questions,
        generated: true,
        loading: false,
        aiGenerated,
        error: errorMessage
          ? `Một số câu hỏi dùng đề dự phòng vì AI báo: ${errorMessage}`
          : "",
      },
    }));
  }

  function updateAnswer(questionId, value) {
    applyUpdate((current) => {
      const grades = { ...current.qa.grades };
      delete grades[questionId];
      return {
        ...current,
        qa: {
          ...current.qa,
          answers: { ...current.qa.answers, [questionId]: value },
          grades,
        },
      };
    });
  }

  async function gradeQuestion(questionId) {
    if (busyRef.current.answerId) return;
    const current = progressRef.current;
    const question = current.qa.questions.find((item) => item.id === questionId);
    const answer = String(current.qa.answers[questionId] || "").trim();
    if (!question) return;
    if (!answer) {
      toast("Hãy gõ câu trả lời tiếng Đức trước khi gửi.");
      return;
    }

    const card =
      current.cards.find((item) => item.id === question.cardId) || current.cards[0];
    busyRef.current.answerId = questionId;
    applyUpdate((previous) => ({
      ...previous,
      qa: { ...previous.qa, gradingId: questionId, error: "" },
    }));

    let grade;
    let errorMessage = "";
    try {
      const result = await checkAnswer(
        card,
        question.question,
        answer,
        current.setup.level,
        question.expectedAnswer,
        current.setup.difficulty
      );
      grade = {
        correct: result.correct,
        corrected: result.corrected,
        explanation: result.explanation,
        score: result.correct ? 10 : isMeaninglessInput(answer) ? 0 : 5,
        maxScore: 10,
        tips: [],
        source: "ai",
      };
    } catch (error) {
      errorMessage = error?.message || "AI chưa chấm được câu trả lời.";
      grade = localAnswerGrade(question, answer, card);
    }

    busyRef.current.answerId = "";
    applyUpdate((previous) => ({
      ...previous,
      qa: {
        ...previous.qa,
        grades: { ...previous.qa.grades, [questionId]: grade },
        gradingId: "",
        error: errorMessage
          ? `AI chưa chấm được: ${errorMessage} Mình đã dùng nhận xét có sẵn để bạn tiếp tục.`
          : "",
      },
    }));
  }

  function goToQaIndex(index) {
    const total = progressRef.current.qa.questions.length;
    if (!total) return;
    applyUpdate((current) => ({
      ...current,
      qa: { ...current.qa, index: Math.min(total - 1, Math.max(0, Math.round(index))) },
    }));
  }

  function finishCardTest() {
    applyUpdate((current) => ({ ...current, finished: true }));
  }

  return {
    progress,
    summary,
    hasSavedProgress,
    sourceCards,
    selectedIds,
    cardCountInput,
    grammarCountInput,
    questionCountInput,
    cardCountValue,
    cardCountInvalid,
    grammarCountValue,
    questionCountValue,
    selectionValid,
    grammarCountInvalid: !Number.isInteger(Number(grammarCountInput)) || grammarCountInput === "",
    questionCountInvalid: !Number.isInteger(Number(questionCountInput)) || questionCountInput === "",
    level,
    difficulty,
    setCardCount,
    setGrammarCount: setGrammarCountInput,
    setQuestionCount: setQuestionCountInput,
    setLevel,
    setDifficulty,
    toggleCard,
    selectQuickCards,
    openSetup,
    resumeCardTest,
    restartCardTest,
    exitCardTest,
    startCardTest,
    goToStage,
    setReviewFlipped,
    goToReviewIndex,
    answerReview,
    chooseMeaningAnswer,
    goToMeaningIndex,
    nextMeaning,
    generateGrammar,
    chooseGrammarAnswer,
    goToGrammarIndex,
    nextGrammar,
    updateSentenceDraft,
    addSentenceDraft,
    removeSentenceDraft,
    gradeSentences,
    generateQuestions,
    updateAnswer,
    gradeQuestion,
    goToQaIndex,
    finishCardTest,
  };
}
