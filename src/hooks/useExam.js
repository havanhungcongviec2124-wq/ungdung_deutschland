import { useCallback, useEffect, useState } from "react";
import { checkAnswer } from "../lib/aiSentence";
import {
  checkExamQuestion,
  generateExamSection,
  generateExamSpeakingCards,
  gradeExamItems,
  startExamSpeaking,
} from "../lib/aiExam";
import {
  applyGeneratedSections,
  applySpeakingCards,
  buildExam,
  examGenerationSamples,
} from "../lib/examBuilder";
import { DEFAULT_EXAM_DIFFICULTY, evaluateExam, countToScore } from "../lib/examLevels";
import {
  addExamHistory,
  createExamId,
  emptyExamState,
  normalizeExamState,
  readExamHistory,
  readExamProgress,
  removeExamHistory,
  saveExamProgress,
} from "../lib/examStorage";

function itemId(task, suffix) {
  return suffix ? `${task.id}::${suffix}` : task.id;
}

function vocabTranscript(task, turns) {
  const lines = [];
  for (const card of task.cards?.ask || []) {
    const turn = turns[`ask-${card.id}`];
    if (turn) lines.push(`Kandidat: ${turn.question}\n${turn.answer}`);
  }
  for (const card of task.cards?.answer || []) {
    const turn = turns[`answer-${card.id}`];
    if (turn) lines.push(`Kandidat: ${turn.answer}`);
  }
  return lines.join("\n");
}

function chatTranscript(messages) {
  return (Array.isArray(messages) ? messages : [])
    .map((message) =>
      `Kandidat ${message.side} (${message.role === "user" ? "Bạn" : "AI"}): ${message.text}`
    )
    .join("\n");
}

// Các Teil tương tác đã có nhận xét riêng từ AI nên không cần gửi lại cho batch chấm điểm.
function deriveSpeakingGrades(section, state) {
  const grades = {};
  for (const task of section.tasks || []) {
    const data = state.speaking?.[task.id] || {};
    if (task.speakingMode === "vocab") {
      const turns = Object.values(data.turns || {});
      const total = (task.cards?.ask?.length || 0) + (task.cards?.answer?.length || 0);
      if (!total || turns.length < total) continue;
      const correctCount = turns.filter((turn) => turn.correct).length;
      grades[task.id] = {
        score: Math.round((correctCount / total) * 25),
        correct: correctCount >= Math.ceil(total * 0.6),
        corrected: turns.map((turn) => turn.corrected).filter(Boolean).join("\n"),
        reference: turns.map((turn) => turn.reference || turn.answer).filter(Boolean).join("\n"),
        errors: turns
          .filter((turn) => !turn.correct)
          .map((turn) => `${turn.label}: ${turn.corrected || turn.answer}`),
        explanation: turns.map((turn) => turn.explanation).filter(Boolean).join(" "),
        tips: [],
        points: turns.map((turn) => turn.correct),
      };
    } else if (task.speakingMode === "planning-chat") {
      const chat = data.chat;
      if (!chat?.done) continue;
      const userLines = (chat.messages || []).filter((message) => message.role === "user");
      const explanations = (chat.messages || [])
        .map((message) => message.explanation)
        .filter(Boolean);
      grades[task.id] = {
        score: 25,
        correct: true,
        corrected: userLines.map((message) => message.text).join("\n"),
        reference: chat.agreement || "",
        errors: [],
        explanation:
          explanations.join(" ") || "Bạn đã trao đổi bằng tiếng Đức và chốt được thỏa thuận.",
        tips: chat.agreement ? [`Thỏa thuận cuối: ${chat.agreement}`] : [],
        points: userLines.map(() => true),
      };
    }
  }
  return grades;
}

function collectItems(section, state) {
  if (!section || !Array.isArray(section.tasks)) return [];
  const items = [];
  for (const task of section.tasks) {
    const answer = String(state.taskAnswers[task.id] || "").trim();
    if (answer) {
      items.push({
        id: itemId(task),
        taskType: task.taskType || section.type,
        prompt: task.prompt,
        hints: task.hints || [],
        reference: task.reference || "",
        answer,
        maxScore: 25,
        taskId: task.id,
      });
    }
    const answers = state.followUpAnswers[task.id] || {};
    for (const followUp of state.followUps[task.id] || []) {
      const followAnswer = String(answers[followUp.id] || "").trim();
      if (!followAnswer) continue;
      items.push({
        id: itemId(task, followUp.id),
        taskType: "speaking",
        prompt: followUp.question,
        hints: followUp.hint ? [followUp.hint] : [],
        reference: "",
        answer: followAnswer,
        maxScore: 25,
        taskId: task.id,
      });
    }
  }
  return items;
}

function averageScore(items, grades) {
  if (!items.length) return 0;
  const sum = items.reduce((total, item) => total + (Number(grades[item.id]?.score) || 0), 0);
  return Math.min(25, Math.round(sum / items.length));
}

const EMPTY_STATE = emptyExamState();

export default function useExam(cards = [], sources = {}, options = {}) {
  const { toast } = options;
  const [initial] = useState(readExamProgress);
  const [history, setHistory] = useState(readExamHistory);
  const [levelId, setLevelId] = useState(initial?.levelId || "");
  const [difficulty, setDifficulty] = useState(initial?.difficulty || DEFAULT_EXAM_DIFFICULTY);
  const [exam, setExam] = useState(initial?.exam || null);
  const [sectionIndex, setSectionIndex] = useState(initial?.sectionIndex || 0);
  const [state, setState] = useState(() => (initial ? normalizeExamState(initial.state) : EMPTY_STATE));
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(
    initial?.generationInterrupted ? "AI tạo đề bị gián đoạn khi tải lại trang; phần chưa tạo xong đã dùng đề ngân hàng." : ""
  );
  const [result, setResult] = useState(initial?.result || null);

  // Lưu tiến trình sau một khoảng ngắn để gõ phím không bị nghẽn bởi localStorage.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveExamProgress({
        version: 1,
        levelId,
        difficulty,
        exam,
        sectionIndex,
        state,
        result,
        generationInterrupted: generating,
        savedAt: Date.now(),
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [levelId, difficulty, exam, sectionIndex, state, result, generating]);

  const selectLevel = useCallback((id) => {
    setLevelId(id);
    setExam(null);
    setSectionIndex(0);
    setState(EMPTY_STATE);
    setError("");
    setResult(null);
  }, []);

  const startExam = useCallback(async () => {
    if (!levelId) return;
    const base = buildExam(levelId, cards, sources, difficulty);
    setExam(base);
    setSectionIndex(0);
    setState(EMPTY_STATE);
    setError("");
    setResult(null);

    // AI tạo biến thể từ ngân hàng của từng phần; lỗi phần nào thì giữ đề ngân hàng phần đó.
    const requests = examGenerationSamples(base);
    const vocabTask = base.sections
      .flatMap((section) => section.tasks || [])
      .find((task) => task.speakingMode === "vocab");
    const seed = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const cardsPromise = vocabTask
      ? generateExamSpeakingCards(levelId, {
          seed,
          difficulty,
          words: (Array.isArray(cards) ? cards : [])
            .flatMap((card) => [card.front, card.word, card.back, card.meaning])
            .map((word) => String(word || "").trim())
            .filter(Boolean)
            .slice(0, 12),
        }).catch(() => null)
      : Promise.resolve(null);
    if (!requests.length && !vocabTask) return;
    setGenerating(true);
    const settled = await Promise.allSettled(
      requests.map((request) => generateExamSection(levelId, { ...request, seed, difficulty }))
    );
    const generated = settled
      .filter((entry) => entry.status === "fulfilled" && entry.value)
      .map((entry) => entry.value);
    const speakingCards = await cardsPromise;
    setExam((current) => {
      if (!current || current.startedAt !== base.startedAt) return current;
      const varied = applyGeneratedSections(current, generated);
      return speakingCards ? applySpeakingCards(varied, speakingCards) : varied;
    });
    setGenerating(false);
  }, [levelId, difficulty, cards, sources]);

  const exitExam = useCallback(() => {
    setExam(null);
    setSectionIndex(0);
    setState(EMPTY_STATE);
    setError("");
    setResult(null);
  }, []);

  const setMcqAnswer = useCallback((questionId, option) => {
    setState((previous) => ({
      ...previous,
      answers: { ...previous.answers, [questionId]: option },
    }));
  }, []);

  const setTaskAnswer = useCallback((taskId, value) => {
    setState((previous) => ({
      ...previous,
      taskAnswers: { ...previous.taskAnswers, [taskId]: value },
    }));
  }, []);

  const setFollowUpAnswer = useCallback((taskId, followUpId, value) => {
    setState((previous) => ({
      ...previous,
      followUpAnswers: {
        ...previous.followUpAnswers,
        [taskId]: { ...(previous.followUpAnswers[taskId] || {}), [followUpId]: value },
      },
    }));
  }, []);

  // Mỗi lượt của Teil 1 thẻ từ được lưu lại để chấm và hiển thị phản hồi ngay.
  const setSpeakingTurn = useCallback((taskId, turnId, turn, task, total) => {
    setState((previous) => {
      const current = previous.speaking?.[taskId] || {};
      const turns = { ...(current.turns || {}), [turnId]: turn };
      const complete = Object.keys(turns).length >= total;
      return {
        ...previous,
        speaking: { ...previous.speaking, [taskId]: { ...current, turns } },
        ...(complete
          ? { taskAnswers: { ...previous.taskAnswers, [taskId]: vocabTranscript(task, turns) } }
          : {}),
      };
    });
  }, []);

  // Teil 3 lưu toàn bộ hội thoại; chỉ coi là hoàn thành khi đã chốt thỏa thuận.
  const setSpeakingChat = useCallback((taskId, chat) => {
    setState((previous) => {
      const current = previous.speaking?.[taskId] || {};
      const answer = chat?.done ? chatTranscript(chat.messages) : "";
      return {
        ...previous,
        speaking: { ...previous.speaking, [taskId]: { ...current, chat } },
        ...(answer ? { taskAnswers: { ...previous.taskAnswers, [taskId]: answer } } : {}),
      };
    });
  }, []);

  const resetSpeakingChat = useCallback((taskId) => {
    setState((previous) => {
      const current = previous.speaking?.[taskId] || {};
      const taskAnswers = { ...previous.taskAnswers };
      delete taskAnswers[taskId];
      return {
        ...previous,
        speaking: { ...previous.speaking, [taskId]: { ...current, chat: null } },
        taskAnswers,
      };
    });
  }, []);

  // Sinh câu hỏi phụ cho phần nói: một yêu cầu AI cho mỗi Teil.
  const generateFollowUps = useCallback(
    async (section, task) => {
      const answer = String(state.taskAnswers[task.id] || "").trim();
      if (!answer) {
        setError("Hãy viết câu trả lời tiếng Đức trước khi tiếp tục hội thoại.");
        return false;
      }
      setBusy(true);
      setError("");
      try {
        const followUps = await startExamSpeaking(
          levelId,
          task.prompt,
          task.hints || [],
          answer,
          exam?.difficulty || difficulty
        );
        setState((previous) => ({
          ...previous,
          followUps: { ...previous.followUps, [task.id]: followUps },
        }));
        return true;
      } catch (caught) {
        setError(caught?.message || "Không tạo được câu hỏi phụ. Hãy thử lại.");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [levelId, difficulty, exam, state.taskAnswers]
  );

  // Chấm tất cả bài tự luận của một phần, chia thành từng nhóm nhỏ để AI phản hồi nhanh.
  const gradeSection = useCallback(
    async (section) => {
      const items = collectItems(section, state);
      if (!items.length) {
        setError("Hãy trả lời ít nhất một câu trong phần này trước khi nộp.");
        return false;
      }
      setBusy(true);
      setError("");
      try {
        const derived = deriveSpeakingGrades(section, state);
        const derivedTaskIds = new Set(Object.keys(derived));
        const pending = items.filter((item) => !derivedTaskIds.has(item.taskId));
        const nextGrades = { ...state.grades, ...derived };
        for (let offset = 0; offset < pending.length; offset += 4) {
          const grades = await gradeExamItems(
            levelId,
            pending.slice(offset, offset + 4),
            exam?.difficulty || difficulty
          );
          grades.forEach((grade, index) => {
            nextGrades[pending[offset + index].id] = grade;
          });
        }
        setState((previous) => ({ ...previous, grades: nextGrades }));
        return true;
      } catch (caught) {
        setError(caught?.message || "AI chấm điểm tạm thời không khả dụng. Hãy thử lại.");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [levelId, difficulty, exam, state]
  );

  const finishExam = useCallback(() => {
    if (!exam) return;
    const scores = {};
    const details = [];
    for (const section of exam.sections) {
      if (section.type === "grammar" || section.type === "listening" || section.type === "reading") {
        const correct = section.questions.filter((question) => state.answers[question.id] === question.answer).length;
        const score = section.type === "grammar"
          ? correct
          : countToScore(correct, section.questions.length);
        scores[section.type === "grammar" ? "grammarCorrect" : section.type === "listening" ? "horen" : "lesen"] = score;
        details.push({
          id: section.id,
          title: section.title,
          type: section.type,
          correct,
          total: section.questions.length,
          score,
          questions: section.questions,
          clips: section.clips || [],
          texts: section.texts || [],
        });
      } else {
        const items = collectItems(section, state);
        const score = averageScore(items, state.grades);
        const key = section.type === "writing" ? "schreiben" : section.type === "speaking" ? "sprechen" : `a1-${section.type}`;
        scores[key] = score;
        details.push({ id: section.id, title: section.title, type: section.type, score, items });
      }
    }

    const a1Scores = exam.levelId === "A1.1" || exam.levelId === "A1.2"
      ? {
          "Viết lại câu": scores["a1-rewrite"] || 0,
          "4 thẻ từ": scores["a1-cards"] || 0,
          Sprechen: scores.sprechen || 0,
          ...(exam.levelId === "A1.2" ? { Schreiben: scores.schreiben || 0 } : {}),
        }
      : undefined;

    const evaluation = evaluateExam(exam.levelId, {
      grammarCorrect: scores.grammarCorrect || 0,
      horen: scores.horen || 0,
      lesen: scores.lesen || 0,
      schreiben: scores.schreiben || 0,
      sprechen: scores.sprechen || 0,
      a1Scores,
    });

    const nextResult = {
      id: createExamId(),
      levelId: exam.levelId,
      difficulty: exam.difficulty,
      sections: details,
      evaluation,
      answers: state.answers,
      grades: state.grades,
      taskAnswers: state.taskAnswers,
      followUps: state.followUps,
      followUpAnswers: state.followUpAnswers,
      finishedAt: Date.now(),
    };
    setHistory(addExamHistory(nextResult));
    setResult(nextResult);
    setExam(null);
    setSectionIndex(0);
  }, [exam, state]);

  const nextSection = useCallback(() => {
    if (!exam) return;
    if (sectionIndex < exam.sections.length - 1) {
      setSectionIndex((index) => index + 1);
      setError("");
      return;
    }
    finishExam();
  }, [exam, sectionIndex, finishExam]);

  const openHistory = useCallback(
    (id) => {
      const item = history.find((entry) => entry.id === id);
      if (!item) return;
      setResult(item.result);
      setExam(null);
      setSectionIndex(0);
      setError("");
    },
    [history]
  );

  const deleteHistory = useCallback(
    (id) => {
      setHistory(removeExamHistory(id));
      toast?.("Đã xóa bài thi khỏi lịch sử.");
    },
    [toast]
  );

  return {
    levelId,
    history,
    openHistory,
    deleteHistory,
    difficulty,
    setDifficulty,
    exam,
    sectionIndex,
    state,
    busy,
    generating,
    error,
    result,
    setError,
    setSectionIndex,
    selectLevel,
    startExam,
    exitExam,
    setMcqAnswer,
    setTaskAnswer,
    setFollowUpAnswer,
    setSpeakingTurn,
    setSpeakingChat,
    resetSpeakingChat,
    generateFollowUps,
    gradeSection,
    nextSection,
    finishExam,
  };
}
