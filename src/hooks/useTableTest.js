import { useMemo, useState } from "react";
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

  async function gradeSentence(card) {
    const cardId = card.id;
    let sentence = "";
    setSession((prev) => {
      sentence = String(prev?.sentences?.[cardId] || "").trim();
      if (!prev) return prev;
      if (!sentence) return prev;
      return {
        ...prev,
        sentenceGrades: { ...prev.sentenceGrades, [cardId]: { loading: true } },
      };
    });
    if (!sentence) {
      toast("Hãy nhập câu tiếng Đức trước khi chấm.");
      return;
    }
    try {
      const result = await checkSentence(card, sentence, sentenceLevel);
      setSession((prev) => prev ? ({
        ...prev,
        sentenceGrades: { ...prev.sentenceGrades, [cardId]: { ...result, loading: false, stale: false } },
      }) : prev);
    } catch (error) {
      setSession((prev) => prev ? ({
        ...prev,
        sentenceGrades: { ...prev.sentenceGrades, [cardId]: { error: error.message || "Không chấm được câu.", loading: false } },
      }) : prev);
    }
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
    check,
    resetAnswers,
    exit,
  };
}
