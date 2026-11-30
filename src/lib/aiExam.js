import { postAi } from "./aiSentence";
import { DEFAULT_EXAM_DIFFICULTY } from "./examLevels";
import { isMeaninglessInput, MEANINGLESS_FEEDBACK } from "./textQuality";

// AI tạo biến thể đề từ các đề mẫu của ngân hàng; seed khác nhau mỗi lần làm.
export async function generateExamSection(level, request) {
  const section = String(request?.section || "");
  const count = Math.min(25, Math.max(1, Math.round(Number(request?.count) || 1)));
  const result = await postAi(
    "/api/exam/generate",
    {
      level,
      section,
      count,
      difficulty: request?.difficulty || DEFAULT_EXAM_DIFFICULTY,
      seed: String(request?.seed || "").slice(0, 60),
      questionsPerClip: request?.questionsPerClip,
      optionCount: request?.optionCount,
      parts: Array.isArray(request?.parts) ? request.parts.slice(0, 4) : [],
      samples: Array.isArray(request?.samples) ? request.samples.slice(0, 4) : [],
    },
    90000
  );
  if (!result || typeof result !== "object") {
    throw new Error("AI trả về đề không hợp lệ.");
  }
  return { section, ...result };
}

// Teil 1 của Sprechen: AI tạo thẻ từ riêng cho từng lần làm bài.
export async function generateExamSpeakingCards(
  level,
  { seed = "", words = [], difficulty = DEFAULT_EXAM_DIFFICULTY } = {}
) {
  const result = await postAi(
    "/api/exam/speaking",
    {
      kind: "cards",
      level,
      difficulty,
      seed: String(seed).slice(0, 60),
      words: words.slice(0, 12).map((word) => String(word || "").trim()).filter(Boolean),
    },
    40000
  );
  const askCards = Array.isArray(result?.askCards) ? result.askCards : [];
  const answerCards = Array.isArray(result?.answerCards) ? result.answerCards : [];
  if (askCards.length < 3 || answerCards.length < 4) {
    throw new Error("AI chưa tạo đủ thẻ từ. Hãy thử lại.");
  }
  return { askCards, answerCards };
}

// Kiểm tra câu hỏi người học đặt cho thẻ từ và lấy câu trả lời tiếng Đức của AI.
export async function checkExamQuestion(level, card, question, difficulty = DEFAULT_EXAM_DIFFICULTY) {
  const value = String(question || "").trim();
  if (!value) throw new Error("Hãy viết câu hỏi tiếng Đức.");
  if (isMeaninglessInput(value)) {
    return {
      correct: false,
      corrected: "",
      explanation: MEANINGLESS_FEEDBACK,
      answer: "",
      answerTranslation: "",
    };
  }
  const result = await postAi(
    "/api/exam/speaking",
    {
      kind: "question",
      level,
      difficulty,
      word: String(card?.word || "").trim(),
      meaning: String(card?.meaning || "").trim(),
      question: value,
    },
    25000
  );
  if (typeof result?.correct !== "boolean" || !String(result?.answer || "").trim()) {
    throw new Error("AI trả về kết quả kiểm tra không hợp lệ.");
  }
  return {
    correct: result.correct,
    corrected: String(result.corrected || (result.correct ? value : "")).trim(),
    explanation: String(result.explanation || "").trim(),
    answer: String(result.answer).trim(),
    answerTranslation: String(result.answerTranslation || "").trim(),
  };
}

// Chấm tối đa 4 bài tự luận trong một yêu cầu để AI phản hồi nhanh và ổn định.
export async function gradeExamItems(level, items, difficulty = DEFAULT_EXAM_DIFFICULTY) {
  const payload = (Array.isArray(items) ? items : [])
    .filter((item) => item && String(item.answer || "").trim())
    .slice(0, 4)
    .map((item) => ({
      id: String(item.id || ""),
      taskType: String(item.taskType || "speaking"),
      prompt: String(item.prompt || "").trim().slice(0, 700),
      hints: Array.isArray(item.hints) ? item.hints.slice(0, 6).map((hint) => String(hint || "").trim()).filter(Boolean) : [],
      answer: String(item.answer || "").trim().slice(0, 1800),
      maxScore: Math.min(25, Math.max(1, Math.round(Number(item.maxScore) || 25))),
      ...(item.reference ? { reference: String(item.reference).trim().slice(0, 600) } : {}),
    }));
  if (!payload.length) throw new Error("Hãy trả lời ít nhất một câu trước khi nộp bài.");

  const meaninglessGrade = (item) => ({
    id: item.id,
    score: 0,
    correct: false,
    corrected: "",
    errors: ["Câu trả lời không có nghĩa"],
    explanation: MEANINGLESS_FEEDBACK,
    tips: [],
    points: item.hints.map(() => false),
  });
  const meaningful = payload.filter((item) => !isMeaninglessInput(item.answer));
  if (!meaningful.length) return payload.map(meaninglessGrade);

  const result = await postAi("/api/exam/grade", { level, difficulty, items: meaningful }, 40000);
  if (!Array.isArray(result?.grades)) {
    throw new Error("AI trả về kết quả chấm điểm không hợp lệ.");
  }
  return payload.map((item) => {
    if (isMeaninglessInput(item.answer)) return meaninglessGrade(item);
    const index = meaningful.indexOf(item);
    const grade = index >= 0 ? result.grades[index] : null;
    return grade ? { ...grade, id: item.id } : meaninglessGrade(item);
  });
}

// Dùng endpoint nói hiện có để tạo 3–4 câu hỏi phụ theo đúng trình độ của bài thi.
export async function startExamSpeaking(level, prompt, hints, answer, difficulty = DEFAULT_EXAM_DIFFICULTY) {
  const value = String(answer || "").trim();
  if (!value) throw new Error("Hãy viết câu trả lời tiếng Đức.");
  if (isMeaninglessInput(value)) {
    throw new Error(MEANINGLESS_FEEDBACK);
  }
  const result = await postAi("/api/speaking/start", {
    level,
    question: String(prompt || "").trim(),
    hints: Array.isArray(hints) ? hints.slice(0, 8).map((hint) => String(hint || "").trim()).filter(Boolean) : [],
    answer: value,
    examMode: true,
    difficulty,
  });
  if (!Array.isArray(result?.followUps)) {
    throw new Error("AI chưa tạo được câu hỏi phụ. Hãy thử lại.");
  }
  return result.followUps
    .filter((item) => item && String(item.question || "").trim())
    .slice(0, 4)
    .map((item, index) => ({
      id: String(item.id || `f${index + 1}`),
      question: String(item.question).trim(),
      translation: String(item.translation || "").trim(),
      hint: String(item.hint || "").trim(),
    }));
}
