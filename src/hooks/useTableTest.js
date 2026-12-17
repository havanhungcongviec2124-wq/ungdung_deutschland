import { useMemo, useRef, useState } from "react";
import { shuffle } from "../lib/appData";
import { checkSentence, readSavedAiLevel, normalizeAiLevel } from "../lib/aiSentence";

function normalizeValue(value) {
  return String(value || "")
    .trim()
    .toLocaleLowerCase("de")
    .replace(/\s+/g, " ");
}

function stripGermanArticle(value) {
  return normalizeValue(value).replace(/^(der|die|das|den|dem|des|ein|eine|einen|einem|einer)\s+/i, "");
}

export function isTableAnswerCorrect(input, answer, direction) {
  const given = normalizeValue(input);
  const expected = normalizeValue(answer);
  if (!given) return false;
  if (given === expected) return true;
  if (direction === "vi-to-de") {
    const g = stripGermanArticle(given);
    const e = stripGermanArticle(expected);
    if (g && e && g === e) return true;
  }
  return false;
}

export function useTableTest({ library, toast, setModal, setView }) {
  const [folderId, setFolderId] = useState(library.activeFolder || "all");
  const [direction, setDirection] = useState("vi-to-de");
  const [session, setSession] = useState(null);
  const sessionRef = useRef(null);
  sessionRef.current = session;
  const [sentenceLevel] = useState(() => normalizeAiLevel(readSavedAiLevel()));

  const folders = useMemo(
    () => [{ id: "all", name: "Tất cả thư mục" }, ...library.folders],
    [library.folders]
  );

  const sourceCards = useMemo(() => {
    if (folderId === "all") return library.cards;
    return library.cards.filter((card) => card.folder_id === folderId);
  }, [folderId, library.cards, library.folders]);

  function openSetup() {
    setFolderId(library.activeFolder || "all");
    setDirection("vi-to-de");
    setModal("table-test-setup");
  }

  function start() {
    const cards = sourceCards.filter((card) => String(card.front || "").trim() && String(card.back || "").trim());
    if (!cards.length) {
      toast("Thư mục này chưa có thẻ từ để kiểm tra.");
      return;
    }
    const folderName = folders.find((folder) => folder.id === folderId)?.name || "Tất cả thư mục";
    setSession({
      folderId,
      folderName,
      direction,
      cards: shuffle(cards),
      answers: {},
      sentences: {},
      sentenceGrades: {},
      checked: false,
      startedAt: Date.now(),
    });
    setModal("");
    setView("table-test");
  }

  function setAnswer(cardId, value) {
    setSession((current) => {
      if (!current || current.checked) return current;
      return { ...current, answers: { ...current.answers, [cardId]: value } };
    });
  }

  function setSentence(cardId, value) {
    setSession((current) => {
      if (!current) return current;
      return {
        ...current,
        sentences: { ...current.sentences, [cardId]: value },
        sentenceGrades: { ...current.sentenceGrades, [cardId]: { ...(current.sentenceGrades?.[cardId] || {}), stale: true } },
      };
    });
  }

  async function gradeSentence(card, options = {}) {
    const { silent = false } = options;
    const cardId = card.id;
    const current = sessionRef.current;
    const sentence = String(current?.sentences?.[cardId] || "").trim();
    if (!sentence) {
      if (!silent) toast("Hãy nhập câu tiếng Đức trước khi chấm.");
      return { skipped: true };
    }
    setSession((prev) => prev ? ({
      ...prev,
      sentenceGrades: { ...prev.sentenceGrades, [cardId]: { loading: true } },
    }) : prev);
    try {
      const result = await checkSentence(card, sentence, sentenceLevel);
      setSession((prev) => prev ? ({
        ...prev,
        sentenceGrades: { ...prev.sentenceGrades, [cardId]: { ...result, loading: false, stale: false } },
      }) : prev);
      return { ok: true };
    } catch (error) {
      setSession((prev) => prev ? ({
        ...prev,
        sentenceGrades: { ...prev.sentenceGrades, [cardId]: { error: error.message || "Không chấm được câu.", loading: false } },
      }) : prev);
      return { ok: false };
    }
  }

  async function gradeAllSentences() {
    const current = sessionRef.current;
    if (!current?.cards?.length) return;
    const targets = current.cards.filter((card) => String(current.sentences?.[card.id] || "").trim());
    if (!targets.length) {
      toast("Bạn chưa nhập câu tiếng Đức nào để AI chấm.");
      return;
    }
    setSession((prev) => prev ? { ...prev, gradingAll: true } : prev);
    let done = 0;
    const CONCURRENCY = 3;
    let index = 0;
    async function worker() {
      while (index < targets.length) {
        const card = targets[index++];
        await gradeSentence(card, { silent: true });
        done += 1;
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length) }, () => worker()));
    setSession((prev) => prev ? { ...prev, gradingAll: false } : prev);
    toast(`AI đã chấm ${done}/${targets.length} câu.`);
  }

  function check() {
    setSession((current) => (current ? { ...current, checked: true } : current));
  }

  function resetAnswers() {
    setSession((current) =>
      current
        ? { ...current, answers: {}, sentences: {}, sentenceGrades: {}, checked: false, startedAt: Date.now() }
        : current
    );
  }

  function exit() {
    setView("cards");
  }

  const result = useMemo(() => {
    if (!session?.checked) return { correct: 0, total: session?.cards.length || 0 };
    const total = session.cards.length;
    const correct = session.cards.filter((card) => {
      const expected = session.direction === "vi-to-de" ? card.front : card.back;
      return isTableAnswerCorrect(session.answers[card.id], expected, session.direction);
    }).length;
    return { correct, total };
  }, [session]);

  return {
    folderId,
    setFolderId,
    direction,
    setDirection,
    folders,
    sourceCards,
    session,
    result,
    openSetup,
    start,
    setAnswer,
    setSentence,
    gradeSentence,
    gradeAllSentences,
    check,
    resetAnswers,
    exit,
  };
}
