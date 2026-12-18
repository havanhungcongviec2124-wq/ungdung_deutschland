import { useMemo, useRef, useState } from "react";
import { readSavedAiLevel, normalizeAiLevel, saveAiLevel } from "../lib/aiSentence";
import { DEFAULT_EXAM_DIFFICULTY } from "../lib/examLevels";
import { checkTranslation, generateTranslationExercises } from "../lib/aiTranslation";

function buildVocabularyContext(cards) {
  const picked = [];
  const seen = new Set();
  for (const card of cards) {
    const word = String(card?.front || "").trim();
    const meaning = String(card?.back || "").trim();
    if (!word || !meaning) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push({ word, meaning });
  }
  return picked;
}

function buildFallbackItems(vocabulary, direction) {
  const pool = [...vocabulary];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const groups = [];
  let index = 0;
  while (index < pool.length) {
    const remaining = pool.length - index;
    const size = remaining === 1 ? 1 : 1 + Math.floor(Math.random() * Math.min(2, remaining));
    groups.push(pool.slice(index, index + size));
    index += size;
  }
  return groups.map((group, position) => {
    const words = group.map((entry) => entry.word);
    const meanings = group.map((entry) => entry.meaning);
    if (direction === "vi-to-de") {
      return {
        id: `f${position + 1}`,
        source: (meanings.length===1?`Trong cuộc sống hằng ngày, tôi thường gặp tình huống liên quan đến ${meanings[0]}.`:meanings.length===2?`Cuối tuần tôi thường dành thời gian cho ${meanings[0]}, và đôi khi tôi cũng bận với ${meanings[1]}.`:`Cuối tuần tôi thường dành thời gian cho ${meanings[0]}, đôi khi tôi cũng làm việc liên quan đến ${meanings[1]}, và ngoài ra tôi còn để ý đến ${meanings[2] || meanings[0]}.`),
        reference: words.map((word) => `Ich verwende das Wort "${word}".`).join(" "),
        words,
      };
    }
    return {
      id: `f${position + 1}`,
      source: words.map((word) => `Das Wort "${word}" ist wichtig.`).join(" "),
      reference: (meanings.length===1?`Trong cuộc sống hằng ngày, tôi thường gặp tình huống liên quan đến ${meanings[0]}.`:meanings.length===2?`Cuối tuần tôi thường dành thời gian cho ${meanings[0]}, và đôi khi tôi cũng bận với ${meanings[1]}.`:`Cuối tuần tôi thường dành thời gian cho ${meanings[0]}, đôi khi tôi cũng làm việc liên quan đến ${meanings[1]}, và ngoài ra tôi còn để ý đến ${meanings[2] || meanings[0]}.`),
      words,
    };
  });
}

export function useTranslationPractice({ library, toast, setView }) {
  const [selectedFolderIds, setSelectedFolderIds] = useState(() => {
    return library?.activeFolder ? [library.activeFolder] : [];
  });
  const [level, setLevelState] = useState(() => normalizeAiLevel(readSavedAiLevel()));
  const [difficulty, setDifficulty] = useState(DEFAULT_EXAM_DIFFICULTY);
  const [direction, setDirection] = useState("vi-to-de");
  const [topic, setTopic] = useState("");
  const [requirement, setRequirement] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [gradingAll, setGradingAll] = useState(false);
  const [session, setSession] = useState(null);
  const sessionRef = useRef(null);
  sessionRef.current = session;

  const folders = library?.folders || [];
  const selectedFolders = useMemo(
    () => folders.filter((folder) => selectedFolderIds.includes(folder.id)),
    [folders, selectedFolderIds]
  );
  const vocabulary = useMemo(() => {
    const cards = (library?.cards || []).filter((card) => selectedFolderIds.includes(card.folder_id));
    return buildVocabularyContext(cards);
  }, [library, selectedFolderIds]);

  function toggleFolder(folderId) {
    setSelectedFolderIds((prev) =>
      prev.includes(folderId) ? prev.filter((id) => id !== folderId) : [...prev, folderId]
    );
  }

  function setLevel(value) {
    const next = normalizeAiLevel(value);
    setLevelState(next);
    saveAiLevel(next);
  }

  async function generate() {
    const text = String(requirement || "").trim();
    if (!text) {
      toast("Hãy nhập yêu cầu bài học để AI tạo câu dịch.");
      return;
    }
    if (!vocabulary.length) {
      toast("Hãy chọn ít nhất một thư mục có thẻ từ.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const result = await generateTranslationExercises({
        level,
        difficulty,
        direction,
        topic: topic.trim(),
        requirement: text,
        vocabulary,
      });
      const items = (result.items || []).map((item) => ({
        ...item,
        answer: "",
        grade: null,
      }));
      setSession({
        level,
        difficulty,
        direction,
        topic: topic.trim(),
        requirement: text,
        folderNames: selectedFolders.map((folder) => folder.name),
        vocabulary,
        items,
        createdAt: Date.now(),
      });
      setView("translation");
    } catch (error) {
      const message = error.message || "Không tạo được câu dịch.";
      setError(message);
      toast(`${message} Đã tạo bài dự phòng từ các thẻ từ.`);
      setSession({
        level,
        difficulty,
        direction,
        topic: topic.trim(),
        requirement: text,
        folderNames: selectedFolders.map((folder) => folder.name),
        vocabulary,
        totalCards: vocabulary.length,
        fallback: true,
        items: buildFallbackItems(vocabulary, direction).map((item) => ({ ...item, answer: "", grade: null })),
        createdAt: Date.now(),
      });
      setView("translation");
    } finally {
      setLoading(false);
    }
  }

  function setAnswer(id, value) {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.map((item) =>
          item.id === id ? { ...item, answer: value, grade: item.grade ? { ...item.grade, stale: true } : item.grade } : item
        ),
      };
    });
  }

  async function gradeOne(item) {
    const current = sessionRef.current;
    const live = current?.items.find((entry) => entry.id === item.id) || item;
    const answer = String(live.answer || "").trim();
    if (!answer) {
      toast("Hãy nhập bản dịch trước khi chấm.");
      return;
    }
    setSession((prev) => prev ? ({
      ...prev,
      items: prev.items.map((entry) => entry.id === item.id ? { ...entry, grade: { loading: true } } : entry),
    }) : prev);
    try {
      const result = await checkTranslation({
        level: current.level,
        difficulty: current.difficulty,
        direction: current.direction,
        source: live.source,
        answer,
        reference: live.reference,
      });
      setSession((prev) => prev ? ({
        ...prev,
        items: prev.items.map((entry) => entry.id === item.id ? { ...entry, grade: { ...result, loading: false, stale: false } } : entry),
      }) : prev);
    } catch (error) {
      setSession((prev) => prev ? ({
        ...prev,
        items: prev.items.map((entry) => entry.id === item.id ? { ...entry, grade: { error: error.message || "Không chấm được.", loading: false } } : entry),
      }) : prev);
    }
  }

  async function gradeAll() {
    const current = sessionRef.current;
    if (!current?.items?.length) return;
    const targets = current.items.filter((item) => String(item.answer || "").trim());
    if (!targets.length) {
      toast("Bạn chưa nhập bản dịch nào để AI chấm.");
      return;
    }
    setGradingAll(true);
    let index = 0;
    async function worker() {
      while (index < targets.length) {
        const item = targets[index++];
        await gradeOne(item);
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, targets.length) }, () => worker()));
    setGradingAll(false);
    toast(`AI đã chấm ${targets.length} câu dịch.`);
  }

  return {
    folders,
    selectedFolderIds,
    selectedFolders,
    vocabulary,
    toggleFolder,
    level,
    setLevel,
    difficulty,
    setDifficulty,
    direction,
    setDirection,
    topic,
    setTopic,
    requirement,
    setRequirement,
    loading,
    error,
    gradingAll,
    session,
    generate,
    setAnswer,
    gradeOne,
    gradeAll,
  };
}
