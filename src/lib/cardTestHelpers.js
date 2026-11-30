import { createQuizOptions, normalizeQuizAnswer, shuffle } from "./appData";
import { GRAMMAR_BANK } from "./examGrammarBank";
import { CARD_TEST_STAGES } from "./cardTestStorage";
import { isMeaninglessInput, MEANINGLESS_FEEDBACK } from "./textQuality";

const GERMAN_ARTICLES = new Set([
  "der", "die", "das", "den", "dem", "des", "ein", "eine", "einer", "einem", "einen",
]);
const QUESTION_STOPWORDS = new Set([
  "der", "die", "das", "den", "dem", "des", "ein", "eine", "einer", "einem", "einen",
  "ich", "du", "er", "sie", "es", "wir", "ihr", "was", "wer", "wo", "wann", "warum",
  "wie", "ist", "bin", "bist", "sind", "hat", "habe", "haben", "mit", "und", "oder",
  "für", "von", "auf", "im", "in", "zu", "zum", "zur",
]);
const NEGATIONS = new Set(["nicht", "kein", "keine", "keinen", "keinem", "keiner", "nie", "niemals"]);

function words(value) {
  return String(value || "")
    .toLocaleLowerCase("de")
    .match(/[\p{L}\p{N}]+/gu) || [];
}

function contentTokens(word) {
  const tokens = words(word);
  const meaningful = tokens.filter((token) => !GERMAN_ARTICLES.has(token));
  return meaningful.length ? meaningful : tokens;
}

export function includesCardWord(sentence, card) {
  const content = contentTokens(card?.front || card?.word || "");
  if (!content.length) return false;
  const answerWords = new Set(words(sentence));
  return content.some((token) => answerWords.has(token));
}

export function buildMeaningOptions(card, pool = []) {
  const options = createQuizOptions(card, pool, "de-to-vi");
  const correct = String(card?.back || "").trim();
  if (!correct) return [];
  const unique = [...new Map(options.map((option) => [normalizeQuizAnswer(option), option])).values()];
  if (!unique.some((option) => normalizeQuizAnswer(option) === normalizeQuizAnswer(correct))) {
    unique.push(correct);
  }
  // Nếu thư mục quá ít nghĩa khác nhau, thêm phương án dự phòng để vẫn là trắc nghiệm.
  const filler = ["Không có nghĩa phù hợp", "Nghĩa khác", "Chưa xác định"];
  let index = 0;
  while (unique.length < 4 && index < filler.length) {
    const candidate = filler[index++];
    if (!unique.some((option) => normalizeQuizAnswer(option) === normalizeQuizAnswer(candidate))) {
      unique.push(candidate);
    }
  }
  return shuffle(unique).slice(0, 4);
}

export function localGrammarQuestions(level, count = 5) {
  const bank = GRAMMAR_BANK[level] || GRAMMAR_BANK["A1.1"] || GRAMMAR_BANK["A1.2"] || [];
  return shuffle(bank)
    .slice(0, Math.min(count, bank.length))
    .map((question, index) => ({
      id: `local-g-${index + 1}`,
      text: question.text,
      options: shuffle(question.options.slice()),
      answer: question.answer,
      explanation: question.explanation || "",
    }));
}

export function localQuestion(card, index = 0) {
  const word = String(card?.front || card?.word || "").trim();
  const meaning = String(card?.back || card?.meaning || "").trim();
  const templates = [
    `Kannst du einen Satz mit „${word}“ bilden?`,
    `Wie benutzt du „${word}“ in einem Satz?`,
    `Erzähl mir kurz etwas mit „${word}“.`,
  ];
  return {
    id: `qa-local-${index + 1}`,
    cardId: card?.id || "",
    question: templates[index % templates.length],
    translation: `Bạn hãy đặt một câu tiếng Đức với từ „${word}“ (${meaning}).`,
    hint: `Dùng từ „${word}“ trong câu trả lời của bạn.`,
    expectedAnswer: `Ich benutze ${word} jeden Tag.`,
  };
}

export function localSentenceGrade(card, sentence) {
  const value = String(sentence || "").trim();
  if (isMeaninglessInput(value)) {
    return {
      sentence: value,
      score: 0,
      maxScore: 10,
      correct: false,
      corrected: "",
      explanation: MEANINGLESS_FEEDBACK,
      tips: [],
      source: "local",
    };
  }
  const count = words(value).length;
  const usesWord = includesCardWord(value, card);
  const correct = usesWord && count >= 3;
  const example = `Ich benutze ${card?.front || card?.word || ""} jeden Tag.`;
  return {
    sentence: value,
    score: correct ? 8 : usesWord ? 6 : 3,
    maxScore: 10,
    correct,
    corrected: correct ? value : usesWord ? value : example,
    explanation: correct
      ? `Bạn đã dùng đúng từ „${card?.front || ""}“ và viết câu đủ rõ nghĩa.`
      : usesWord
        ? `Bạn đã dùng đúng từ, nhưng câu còn ngắn. Bạn có thể mở rộng như: ${example}`
        : `Câu của bạn chưa có từ „${card?.front || ""}“. Bạn có thể viết: ${example}`,
    tips: correct ? [] : [`Đưa „${card?.front || ""}“ vào câu và viết ít nhất 3 từ.`],
    source: "local",
  };
}

export function localAnswerGrade(question, answer, card) {
  const value = String(answer || "").trim();
  if (isMeaninglessInput(value)) {
    return {
      correct: false,
      corrected: "",
      explanation: MEANINGLESS_FEEDBACK,
      score: 0,
      maxScore: 10,
      tips: [],
      source: "local",
    };
  }
  const answerTokens = words(value);
  const answerSet = new Set(answerTokens);
  if (answerTokens.some((token) => NEGATIONS.has(token))) {
    return {
      correct: false,
      corrected: String(question?.expectedAnswer || value).trim(),
      explanation: `Câu trả lời của bạn dùng từ phủ định làm đổi ý. Bạn thử trả lời trực tiếp hơn.`,
      score: 2,
      maxScore: 10,
      tips: [],
      source: "local",
    };
  }

  const expected = words(question?.expectedAnswer).filter((token) => !QUESTION_STOPWORDS.has(token));
  const meaningful = expected.length ? expected : words(question?.expectedAnswer);
  const overlap = meaningful.length
    ? meaningful.filter((token) => answerSet.has(token)).length / meaningful.length
    : 0;
  const correct = answerTokens.length >= 3 && (overlap >= 0.5 || includesCardWord(value, card));
  return {
    correct,
    corrected: correct && !question?.expectedAnswer ? value : String(question?.expectedAnswer || value).trim(),
    explanation: correct
      ? "Bạn trả lời đúng ý câu hỏi và dùng tiếng Đức tự nhiên."
      : `Bạn nên trả lời đầy đủ hơn bằng tiếng Đức. Gợi ý: ${question?.expectedAnswer || "viết ít nhất 3 từ"}.`,
    score: correct ? 10 : answerTokens.length >= 2 ? 5 : 2,
    maxScore: 10,
    tips: [],
    source: "local",
  };
}

export function summarizeCardTest(progress) {
  const cards = Array.isArray(progress?.cards) ? progress.cards : [];
  const reviewAnswers = progress?.reviewAnswers || {};
  const reviewTotal = cards.length;
  const reviewCorrect = cards.filter((card) => reviewAnswers[card.id] === true).length;

  const meaningAnswers = progress?.meaning?.answers || {};
  const meaningTotal = cards.length;
  const meaningCorrect = cards.filter(
    (card) =>
      meaningAnswers[card.id] !== undefined &&
      normalizeQuizAnswer(meaningAnswers[card.id]) === normalizeQuizAnswer(card.back)
  ).length;

  const grammarQuestions = progress?.grammar?.questions || [];
  const grammarAnswers = progress?.grammar?.answers || {};
  const grammarTotal = grammarQuestions.length;
  const grammarCorrect = grammarQuestions.filter(
    (question) => grammarAnswers[question.id] === question.answer
  ).length;

  const sentenceGrades = Object.values(progress?.sentences?.grades || {}).flat();
  const sentenceScore = sentenceGrades.reduce((sum, grade) => sum + (Number(grade.score) || 0), 0);
  const sentenceMax = sentenceGrades.reduce(
    (sum, grade) => sum + (Number(grade.maxScore) || 10),
    0
  );
  const sentenceCorrect = sentenceGrades.filter((grade) => grade.correct).length;

  const qaQuestions = progress?.qa?.questions || [];
  const qaGrades = progress?.qa?.grades || {};
  const qaTotal = qaQuestions.length;
  const qaCorrect = qaQuestions.filter((question) => qaGrades[question.id]?.correct).length;

  const stages = [
    {
      id: CARD_TEST_STAGES[0].id,
      label: CARD_TEST_STAGES[0].label,
      correct: reviewCorrect,
      total: reviewTotal,
      detail: `${reviewCorrect}/${reviewTotal} thẻ đã nhớ`,
    },
    {
      id: CARD_TEST_STAGES[1].id,
      label: CARD_TEST_STAGES[1].label,
      correct: meaningCorrect,
      total: meaningTotal,
      detail: `${meaningCorrect}/${meaningTotal} đáp án đúng`,
    },
    {
      id: CARD_TEST_STAGES[2].id,
      label: CARD_TEST_STAGES[2].label,
      correct: grammarCorrect,
      total: grammarTotal,
      detail: `${grammarCorrect}/${grammarTotal} câu đúng`,
    },
    {
      id: CARD_TEST_STAGES[3].id,
      label: CARD_TEST_STAGES[3].label,
      correct: sentenceCorrect,
      total: sentenceGrades.length,
      detail: `${sentenceScore}/${sentenceMax || 0} điểm câu`,
    },
    {
      id: CARD_TEST_STAGES[4].id,
      label: CARD_TEST_STAGES[4].label,
      correct: qaCorrect,
      total: qaTotal,
      detail: `${qaCorrect}/${qaTotal} câu đúng`,
    },
  ].map((stage) => ({
    ...stage,
    percent:
      stage.id === "sentences"
        ? sentenceMax
          ? Math.round((sentenceScore / sentenceMax) * 100)
          : 0
        : stage.total
          ? Math.round((stage.correct / stage.total) * 100)
          : 0,
  }));

  const scored = stages.filter((stage) => stage.total > 0);
  const overall = scored.length
    ? Math.round(scored.reduce((sum, stage) => sum + stage.percent, 0) / scored.length)
    : 0;

  return {
    stages,
    overall,
    sentenceScore,
    sentenceMax,
  };
}
