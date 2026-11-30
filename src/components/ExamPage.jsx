import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  Headphones,
  History,
  Lightbulb,
  MessageCircle,
  Mic,
  PenLine,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  XCircle,
} from "lucide-react";
import {
  EXAM_DIFFICULTIES,
  EXAM_LEVELS,
  GRAMMAR_PASS,
  GRAMMAR_TOTAL,
  SKILL_PASS_TOTAL,
  SPEAKING_MIN_FROM_A22,
  getExamDifficulty,
  getExamLevel,
} from "../lib/examLevels";
import { checkAnswer } from "../lib/aiSentence";
import { checkExamQuestion } from "../lib/aiExam";
import { countGermanWords } from "../lib/aiWriting";
import ScheduleDialogue from "./ScheduleDialogue";
import ConfirmModal from "./modals/ConfirmModal";

const SECTION_ICONS = {
  grammar: BookOpenCheck,
  listening: Headphones,
  reading: ClipboardCheck,
  writing: PenLine,
  speaking: Mic,
  rewrite: PenLine,
  cards: Sparkles,
};

function German({ children, className = "" }) {
  return <span className={`exam-german ${className}`}>{children}</span>;
}

function LevelPicker({ flow }) {
  const selected = getExamLevel(flow.levelId);
  const difficulty = getExamDifficulty(flow.difficulty);
  return (
    <div className="exam-page">
      <div className="exam-hero">
        <div>
          <div className="exam-eyebrow">LÀM BÀI TEST · 6 TRÌNH ĐỘ</div>
          <h1 className="section-title">Chọn trình độ bạn muốn thi thử</h1>
          <p className="exam-lead">
            Mỗi trình độ có cấu trúc đề riêng. Chọn trình độ và độ khó (dễ, vừa phải, khó, siêu khó),
            AI sẽ soạn đề ngay khi bạn bấm bắt đầu từ ngân hàng của trình độ đó, còn SMS/Email và Teil 3
            lấy ngẫu nhiên từ mục Luyện viết và Thống nhất lịch trình. Bạn làm từng phần theo thứ tự,
            AI chấm bài viết và bài nói bằng tiếng Việt, ngữ pháp, nghe và đọc được chấm ngay trên thiết bị.
          </p>
        </div>
        <div className="exam-rule-card">
          <strong>Quy định chung</strong>
          <ul>
            <li>Grammatik 25 câu, đỗ riêng từ {GRAMMAR_PASS}/{GRAMMAR_TOTAL} câu, không cộng vào tổng điểm.</li>
            <li>Từ A2.1: 4 kỹ năng mỗi kỹ năng /25, tổng /100, đỗ từ {SKILL_PASS_TOTAL}/100.</li>
            <li>Từ A2.2: cần thêm Sprechen ≥ {SPEAKING_MIN_FROM_A22}/25 dù tổng đã đạt.</li>
          </ul>
        </div>
      </div>

      <div className="exam-level-grid">
        {EXAM_LEVELS.map((level) => {
          const active = level.id === flow.levelId;
          return (
            <button
              type="button"
              key={level.id}
              className={`exam-level-card ${active ? "active" : ""}`}
              onClick={() => flow.selectLevel(level.id)}
            >
              <div className="exam-level-top">
                <span className="exam-level-badge">{level.label}</span>
                <span className="exam-level-name">{level.name}</span>
              </div>
              <p className="exam-level-summary">{level.summary}</p>
              <ul className="exam-level-structure">
                {level.structure.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <span className="exam-level-select">{active ? "Đã chọn" : "Chọn trình độ"}</span>
            </button>
          );
        })}
      </div>

      <div className="exam-difficulty-panel">
        <div className="exam-difficulty-head">
          <div>
            <h2>Chọn độ khó đề</h2>
            <p>
              AI sẽ tạo đề theo <strong>{selected ? selected.label : "trình độ bạn chọn"}</strong> và độ khó
              bạn chọn ở đây. Bạn có thể đổi độ khó trước khi bấm bắt đầu.
            </p>
          </div>
          <span className="exam-difficulty-current">
            {selected ? `${selected.label} · ` : ""}{difficulty.label}
          </span>
        </div>
        <div className="exam-difficulty-grid">
          {EXAM_DIFFICULTIES.map((item) => {
            const active = item.id === flow.difficulty;
            return (
              <button
                type="button"
                key={item.id}
                className={`exam-difficulty-card ${active ? "active" : ""}`}
                onClick={() => flow.setDifficulty(item.id)}
              >
                <span className="exam-difficulty-label">{item.label}</span>
                <span className="exam-difficulty-desc">{item.description}</span>
                <span className="exam-difficulty-check">{active ? "Đã chọn" : "Chọn độ khó"}</span>
              </button>
            );
          })}
        </div>
      </div>

      <ExamHistory flow={flow} />

      <div className="exam-start-row">
        {selected ? (
          <p className="exam-selected-note">
            Bạn đã chọn <strong>{selected.label}</strong> · độ khó <strong>{difficulty.label}</strong> · {selected.summary}.
            Nhấn nút bên phải để bắt đầu.
          </p>
        ) : (
          <p className="exam-selected-note">Chọn một trình độ ở trên để xem cấu trúc đề trước khi làm bài.</p>
        )}
        <button type="button" className="btn-primary" disabled={!selected} onClick={flow.startExam}>
          Bắt đầu làm bài <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}

function ExamHistory({ flow }) {
  const [confirmId, setConfirmId] = useState("");
  const history = Array.isArray(flow.history) ? flow.history : [];
  if (!history.length) return null;

  return (
    <section className="exam-history">
      <div className="exam-history-head">
        <div>
          <h2><History size={18} /> Đề đã làm</h2>
          <p>
            Những đề AI đã soạn và bạn đã nộp, lưu trên thiết bị này. Bấm “Xem chi tiết” để lại xem
            đáp án, nhận xét và điểm của từng lần làm.
          </p>
        </div>
        <span className="exam-history-count">{history.length} bài</span>
      </div>
      <div className="exam-history-list">
        {history.map((item) => {
          const level = getExamLevel(item.levelId);
          const evaluation = item.result?.evaluation || {};
          const scoreText =
            evaluation.type === "four-skills"
              ? `${evaluation.total || 0}/100`
              : `${evaluation.grammar?.correct || 0}/${GRAMMAR_TOTAL} Grammatik`;
          return (
            <div className="exam-history-item" key={item.id}>
              <div className="exam-history-info">
                <strong>
                  {level?.label || item.levelId} · {getExamDifficulty(item.difficulty).label}
                </strong>
                <span>
                  {new Date(item.finishedAt).toLocaleString("vi-VN")} · {scoreText}
                </span>
              </div>
              <span className={`exam-history-status ${item.passed ? "passed" : "failed"}`}>
                {item.passed ? "Đỗ" : "Trượt"}
              </span>
              <div className="exam-history-actions">
                <button
                  type="button"
                  className="btn-secondary btn-small"
                  onClick={() => flow.openHistory(item.id)}
                >
                  Xem chi tiết
                </button>
                <button
                  type="button"
                  className="btn-danger btn-small"
                  aria-label="Xóa bài thi"
                  onClick={() => setConfirmId(item.id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {confirmId && (
        <ConfirmModal
          title="Xóa bài thi"
          message="Bạn muốn xóa bài thi này khỏi lịch sử? Hành động này không thể hoàn tác."
          onConfirm={() => {
            flow.deleteHistory(confirmId);
            setConfirmId("");
          }}
          onClose={() => setConfirmId("")}
        />
      )}
    </section>
  );
}

function McqList({ questions, answers, onAnswer, start = 1 }) {
  return (
    <div className="exam-question-list">
      {questions.map((question, index) => (
        <div className="exam-question" key={question.id}>
          <div className="exam-question-head">
            <span className="exam-question-number">Câu {start + index}</span>
            <German>{question.text}</German>
          </div>
          <div className="exam-options">
            {question.options.map((option, optionIndex) => (
              <button
                type="button"
                key={`${question.id}-${optionIndex}`}
                className={`exam-option ${answers[question.id] === option ? "selected" : ""}`}
                onClick={() => onAnswer(question.id, option)}
              >
                <span className="exam-option-key">{String.fromCharCode(65 + optionIndex)}</span>
                <German>{option}</German>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function GrammarView({ section, state, onAnswer }) {
  const [page, setPage] = useState(0);
  const pageSize = 5;
  const totalPages = Math.ceil(section.questions.length / pageSize);
  const questions = section.questions.slice(page * pageSize, (page + 1) * pageSize);
  return (
    <div>
      <div className="exam-subnav">
        <span>Trang {page + 1} / {totalPages}</span>
        <div className="exam-subnav-buttons">
          <button type="button" className="btn-secondary btn-small" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            <ArrowLeft size={14} /> Trước
          </button>
          <button type="button" className="btn-secondary btn-small" disabled={page === totalPages - 1} onClick={() => setPage((p) => p + 1)}>
            Sau <ArrowRight size={14} />
          </button>
        </div>
      </div>
      <McqList questions={questions} answers={state.answers} onAnswer={onAnswer} start={page * pageSize + 1} />
    </div>
  );
}

function ListeningView({ section, state, onAnswer, onSpeak }) {
  let questionStart = 1;
  return (
    <div className="exam-clip-list">
      {section.clips.map((clip, index) => {
        const start = questionStart;
        questionStart += clip.questions.length;
        return (
          <div className="exam-clip" key={clip.id}>
            <div className="exam-clip-head">
              <div>
                <strong>{clip.part || `Đoạn ${index + 1}`}</strong>
                <p className="exam-muted">Nghe bản ghi rồi trả lời {clip.questions.length} câu bên dưới. Transcript chỉ hiện ở trang kết quả.</p>
              </div>
              <button type="button" className="btn-secondary" onClick={() => onSpeak(clip.script)}>
                <Volume2 size={16} /> Nghe lại
              </button>
            </div>
            <McqList questions={clip.questions} answers={state.answers} onAnswer={onAnswer} start={start} />
          </div>
        );
      })}
    </div>
  );
}

function ReadingView({ section, state, onAnswer }) {
  let questionStart = 1;
  return (
    <div className="exam-clip-list">
      {section.texts.map((text, index) => {
        const start = questionStart;
        questionStart += text.questions.length;
        return (
          <div className="exam-clip" key={text.id}>
            <div className="exam-clip-head">
              <strong>{text.part || `Đoạn ${index + 1}`}</strong>
            </div>
            <div className="exam-reading-text">
              <German>{text.text}</German>
            </div>
            {Array.isArray(text.ads) && text.ads.length > 0 && (
              <div className="exam-reading-ads">
                {text.ads.map((item) => (
                  <div className="exam-reading-ad" key={item.label}>
                    <strong className="exam-reading-ad-label">{item.label}</strong>
                    <German>{item.text}</German>
                  </div>
                ))}
              </div>
            )}
            <McqList questions={text.questions} answers={state.answers} onAnswer={onAnswer} start={start} />
          </div>
        );
      })}
    </div>
  );
}

function WritingGradeCard({ task, grade }) {
  return (
    <div className={`speaking-feedback ${grade.correct ? "good" : "bad"}`}>
      <div className="speaking-feedback-title">
        {grade.correct ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
        <strong>
          {task.label || "Schreiben"} · {grade.correct ? "Bài viết đạt yêu cầu" : "Bài viết cần sửa"}
        </strong>
        <span className="writing-score">{grade.writingScore}/10</span>
      </div>
      {grade.points?.length > 0 && (
        <div className="writing-points">
          {grade.points.map((covered, index) => (
            <span key={index} className={covered ? "covered" : "missed"}>
              {covered ? <CheckCircle2 size={12} /> : <XCircle size={12} />} Ý {index + 1}
            </span>
          ))}
        </div>
      )}
      {!grade.correct && grade.corrected && (
        <p>
          <span>Bài gợi ý đã sửa: </span>
          <em>{grade.corrected}</em>
        </p>
      )}
      {grade.wordCount > 0 && <p className="exam-muted">{grade.wordCount} từ</p>}
      <p>{grade.explanation}</p>
    </div>
  );
}

function GradeCard({ task, grade }) {
  if (!grade) return null;
  if (grade.writing) return <WritingGradeCard task={task} grade={grade} />;
  return (
    <div className={`exam-grade ${grade.score >= 15 ? "good" : "weak"}`}>
      <div className="exam-grade-head">
        <strong>{task.label || "Kết quả chấm"}</strong>
        <span className="exam-grade-score">{grade.score}/25</span>
      </div>
      <div className="exam-grade-grid">
        <div>
          {grade.corrected ? (
            <>
              <span className="exam-feedback-label">Câu đã sửa đúng bằng tiếng Đức</span>
              <German className="exam-feedback-german">{grade.corrected}</German>
            </>
          ) : (
            <p>Câu trả lời của bạn không có nghĩa gì cả.</p>
          )}
        </div>
        <div>
          <span className="exam-feedback-label">Đáp án mẫu</span>
          <German className="exam-feedback-german">{grade.reference || "—"}</German>
        </div>
      </div>
      {grade.errors.length > 0 && (
        <div className="exam-feedback-block">
          <span className="exam-feedback-label">Lỗi cụ thể</span>
          <ul>{grade.errors.map((error, index) => <li key={index}>{error}</li>)}</ul>
        </div>
      )}
      <p className="exam-feedback-text">{grade.explanation}</p>
      {grade.tips.length > 0 && (
        <div className="exam-feedback-block tips">
          <span className="exam-feedback-label"><Lightbulb size={14} /> Gợi ý cải thiện</span>
          <ul>{grade.tips.map((tip, index) => <li key={index}>{tip}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

function BoardView({ boardA, boardB }) {
  if (!boardA || !boardB) return null;
  return (
    <div className="exam-board">
      <div>
        <span className="exam-board-label">PHIẾU CỦA BẠN</span>
        {boardA.map((line, index) => <German key={index}>{line}</German>)}
      </div>
      <div>
        <span className="exam-board-label">PHIẾU CỦA AI</span>
        {boardB.map((line, index) => <German key={index}>{line}</German>)}
      </div>
    </div>
  );
}

function ExamVocabTask({ task, flow, onSpeak }) {
  const { state } = flow;
  const turns = state.speaking?.[task.id]?.turns || {};
  const askCards = task.cards?.ask || [];
  const answerCards = task.cards?.answer || [];
  const total = askCards.length + answerCards.length;
  const locked = Boolean(state.grades[task.id]);
  const [drafts, setDrafts] = useState({});
  const [checking, setChecking] = useState("");
  const [errors, setErrors] = useState({});

  function setDraft(id, value) {
    setDrafts((previous) => ({ ...previous, [id]: value }));
  }

  async function submitAsk(card) {
    const key = `ask-${card.id}`;
    const question = String(drafts[key] || "").trim();
    if (!question) {
      setErrors((previous) => ({ ...previous, [key]: "Hãy viết câu hỏi tiếng Đức trước khi gửi." }));
      return;
    }
    setChecking(key);
    setErrors((previous) => ({ ...previous, [key]: "" }));
    try {
      const result = await checkExamQuestion(
        flow.levelId,
        card,
        question,
        flow.exam?.difficulty || flow.difficulty
      );
      flow.setSpeakingTurn(
        task.id,
        key,
        {
          kind: "ask",
          label: `Câu hỏi với „${card.word}“`,
          question,
          correct: result.correct,
          corrected: result.corrected,
          explanation: result.explanation,
          answer: result.answer,
          answerTranslation: result.answerTranslation,
          reference: result.answer,
        },
        task,
        total
      );
    } catch (caught) {
      setErrors((previous) => ({ ...previous, [key]: caught.message || "AI chưa kiểm tra được. Hãy thử lại." }));
    } finally {
      setChecking("");
    }
  }

  async function submitAnswer(card) {
    const key = `answer-${card.id}`;
    const answer = String(drafts[key] || "").trim();
    if (!answer) {
      setErrors((previous) => ({ ...previous, [key]: "Hãy viết câu trả lời tiếng Đức trước khi gửi." }));
      return;
    }
    setChecking(key);
    setErrors((previous) => ({ ...previous, [key]: "" }));
    try {
      const result = await checkAnswer(
        { front: card.word, back: card.meaning },
        card.question,
        answer,
        flow.levelId,
        card.expectedAnswer,
        flow.exam?.difficulty || flow.difficulty
      );
      flow.setSpeakingTurn(
        task.id,
        key,
        {
          kind: "answer",
          label: `Câu trả lời với „${card.word}“`,
          answer,
          correct: result.correct,
          corrected: result.corrected,
          explanation: result.explanation,
          reference: card.expectedAnswer,
        },
        task,
        total
      );
    } catch (caught) {
      setErrors((previous) => ({ ...previous, [key]: caught.message || "AI chưa chấm được. Hãy thử lại." }));
    } finally {
      setChecking("");
    }
  }

  const completed = total > 0 && Object.keys(turns).length >= total;

  return (
    <div className="exam-vocab">
      <div className="exam-vocab-intro">
        <MessageCircle size={18} />
        <p>
          AI vừa tạo {askCards.length} thẻ để <strong>bạn đặt câu hỏi</strong> và {answerCards.length} thẻ để
          <strong> AI hỏi bạn</strong>. Mỗi lượt được kiểm tra ngay; giải thích bằng tiếng Việt.
        </p>
      </div>

      <div className="exam-vocab-grid">
        <section className="exam-vocab-column">
          <h3>Bạn hỏi · AI trả lời</h3>
          {askCards.map((card) => {
            const key = `ask-${card.id}`;
            const turn = turns[key];
            return (
              <div className="exam-vocab-card" key={key}>
                <div className="exam-vocab-word">
                  <German>{card.word}</German>
                  <span>{card.meaning}</span>
                </div>
                {card.hint && <p className="exam-muted">Gợi ý: {card.hint}</p>}
                <label htmlFor={`exam-${key}`}>Câu hỏi tiếng Đức của bạn</label>
                <textarea
                  id={`exam-${key}`}
                  className="exam-textarea compact"
                  rows={2}
                  value={drafts[key] || ""}
                  disabled={Boolean(turn) || locked || checking === key}
                  placeholder={`Stellen Sie eine Frage mit „${card.word}“…`}
                  onChange={(event) => setDraft(key, event.target.value)}
                />
                {errors[key] && <p className="form-error">{errors[key]}</p>}
                {!turn && (
                  <button
                    type="button"
                    className="btn-secondary btn-small"
                    disabled={locked || checking === key}
                    onClick={() => submitAsk(card)}
                  >
                    <Send size={14} /> {checking === key ? "AI đang trả lời…" : "Gửi câu hỏi"}
                  </button>
                )}
                {turn && (
                  <div className={`exam-turn-feedback ${turn.correct ? "good" : "weak"}`}>
                    <span className="exam-feedback-label">AI kiểm tra câu hỏi</span>
                    {turn.corrected ? <German>{turn.corrected}</German> : <p>Câu hỏi của bạn không có nghĩa gì cả.</p>}
                    {turn.answer && (
                      <>
                        <span className="exam-feedback-label">AI trả lời bằng tiếng Đức</span>
                        <German>{turn.answer}</German>
                        {turn.answerTranslation && <small>🇻🇳 {turn.answerTranslation}</small>}
                        <button type="button" className="btn-ghost btn-small" onClick={() => onSpeak(turn.answer)}>
                          <Volume2 size={13} /> Nghe câu trả lời
                        </button>
                      </>
                    )}
                    {turn.explanation && <p>{turn.explanation}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </section>

        <section className="exam-vocab-column">
          <h3>AI hỏi · bạn trả lời</h3>
          {answerCards.map((card) => {
            const key = `answer-${card.id}`;
            const turn = turns[key];
            return (
              <div className="exam-vocab-card" key={key}>
                <div className="exam-vocab-word">
                  <German>{card.word}</German>
                  <span>{card.meaning}</span>
                </div>
                <div className="exam-ai-question">
                  <German>{card.question}</German>
                  <button type="button" className="voice-button" onClick={() => onSpeak(card.question)}>
                    <Volume2 size={13} />
                  </button>
                </div>
                {card.translation && <p className="exam-muted">Nghĩa: {card.translation}</p>}
                {card.hint && <p className="exam-muted">Gợi ý: {card.hint}</p>}
                <label htmlFor={`exam-${key}`}>Câu trả lời của bạn</label>
                <textarea
                  id={`exam-${key}`}
                  className="exam-textarea compact"
                  rows={2}
                  value={drafts[key] || ""}
                  disabled={Boolean(turn) || locked || checking === key}
                  placeholder="Antworten Sie auf Deutsch…"
                  onChange={(event) => setDraft(key, event.target.value)}
                />
                {errors[key] && <p className="form-error">{errors[key]}</p>}
                {!turn && (
                  <button
                    type="button"
                    className="btn-secondary btn-small"
                    disabled={locked || checking === key}
                    onClick={() => submitAnswer(card)}
                  >
                    <Send size={14} /> {checking === key ? "AI đang chấm…" : "Gửi câu trả lời"}
                  </button>
                )}
                {turn && (
                  <div className={`exam-turn-feedback ${turn.correct ? "good" : "weak"}`}>
                    {turn.corrected ? (
                      <>
                        <span className="exam-feedback-label">Câu đã sửa đúng bằng tiếng Đức</span>
                        <German>{turn.corrected}</German>
                      </>
                    ) : (
                      <p>Câu trả lời của bạn không có nghĩa gì cả.</p>
                    )}
                    {turn.reference && (
                      <>
                        <span className="exam-feedback-label">Đáp án mẫu</span>
                        <German>{turn.reference}</German>
                      </>
                    )}
                    {turn.explanation && <p>{turn.explanation}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>

      <p className={`exam-vocab-status ${completed ? "done" : ""}`}>
        {completed
          ? `Đã hoàn thành ${total}/${total} lượt. Bấm “Chấm phần này” để xem điểm.`
          : `Đã xong ${Object.keys(turns).length}/${total} lượt.`}
      </p>
      {state.grades[task.id] && <GradeCard task={task} grade={state.grades[task.id]} />}
    </div>
  );
}

function ExamPlanningChatTask({ task, flow, onSpeak }) {
  const chat = flow.state.speaking?.[task.id]?.chat;
  const board = useMemo(
    () => ({ id: task.id, question: task.question || task.prompt, sheets: task.sheets }),
    [task.id, task.question, task.prompt, task.sheets]
  );
  return (
    <div className="exam-task">
      <div className="exam-task-head">
        <span className="exam-task-label">{task.label || "Teil 3"}</span>
        {task.format && <span className="exam-format-badge">{task.format}</span>}
      </div>
      <p className="exam-muted">{task.prompt}</p>
      <ScheduleDialogue
        board={board}
        onSpeak={onSpeak}
        examMode
        initialChat={chat}
        onExamFinish={(result) => flow.setSpeakingChat(task.id, result)}
        onExamReset={() => flow.resetSpeakingChat(task.id)}
        onExamChange={(data) => flow.setSpeakingChat(task.id, data)}
      />
      {flow.state.grades[task.id] && <GradeCard task={task} grade={flow.state.grades[task.id]} />}
      {!chat?.done && (
        <p className="exam-vocab-status">
          Bạn có thể bấm “Chấm phần này” dù hai bên chưa chốt được lịch; AI sẽ chấm theo hội thoại hiện có.
        </p>
      )}
    </div>
  );
}

function TaskView({ task, section, state, flow, onSpeak }) {
  if (task.speakingMode === "vocab") {
    return <ExamVocabTask task={task} flow={flow} onSpeak={onSpeak} />;
  }
  if (task.speakingMode === "planning-chat") {
    return <ExamPlanningChatTask task={task} flow={flow} onSpeak={onSpeak} />;
  }
  const answer = state.taskAnswers[task.id] || "";
  const grade = state.grades[task.id];
  const followUps = state.followUps[task.id] || [];
  const followAnswers = state.followUpAnswers[task.id] || {};
  const readOnly = Boolean(grade);
  const followUpGradeId = (id) => `${task.id}::${id}`;

  return (
    <div className="exam-task">
      <div className="exam-task-head">
        <span className="exam-task-label">{task.label || section.title}</span>
        {task.format && <span className="exam-format-badge">{task.format}</span>}
      </div>
      <German className="exam-task-prompt">{task.prompt}</German>
      {task.hints.length > 0 && (
        <ul className="exam-hints">
          {task.hints.map((hint, index) => <li key={index}>{hint}</li>)}
        </ul>
      )}
      <BoardView boardA={task.boardA} boardB={task.boardB} />
      <textarea
        className="exam-textarea"
        value={answer}
        readOnly={readOnly}
        placeholder="Viết câu trả lời tiếng Đức của bạn ở đây…"
        onChange={(event) => flow.setTaskAnswer(task.id, event.target.value)}
      />
      <div className="exam-task-foot">
        <span className="exam-muted">
          {countGermanWords(answer)} từ {task.minWords ? `· gợi ý ${task.minWords}–${task.maxWords} từ` : ""}
        </span>
        <div className="exam-task-actions">
          <button type="button" className="btn-secondary btn-small" onClick={() => onSpeak(task.prompt)}>
            <Play size={14} /> Nghe đề
          </button>
          {section.type === "speaking" && followUps.length === 0 && (
            <button
              type="button"
              className="btn-secondary btn-small"
              disabled={flow.busy || !answer.trim()}
              onClick={() => flow.generateFollowUps(section, task)}
            >
              <Sparkles size={14} /> {grade ? "Thử lại câu hỏi phụ" : "Tiếp tục hội thoại"}
            </button>
          )}
        </div>
      </div>

      {grade && <GradeCard task={task} grade={grade} />}

      {followUps.length > 0 && (
        <div className="exam-followups">
          <div className="exam-followups-title">AI hỏi thêm {followUps.length} câu · trả lời bằng tiếng Đức</div>
          {followUps.map((followUp, index) => (
            <div className="exam-followup" key={followUp.id}>
              <div className="exam-followup-head">
                <span className="exam-question-number">Câu phụ {index + 1}</span>
                <German>{followUp.question}</German>
              </div>
              {followUp.translation && <p className="exam-muted">Nghĩa: {followUp.translation}</p>}
              {followUp.hint && <p className="exam-muted">Gợi ý: {followUp.hint}</p>}
              <textarea
                className="exam-textarea compact"
                value={followAnswers[followUp.id] || ""}
                readOnly={Boolean(state.grades[followUpGradeId(followUp.id)])}
                placeholder="Trả lời bằng tiếng Đức…"
                onChange={(event) => flow.setFollowUpAnswer(task.id, followUp.id, event.target.value)}
              />
              {state.grades[followUpGradeId(followUp.id)] && (
                <GradeCard
                  task={{ label: `Câu phụ ${index + 1}` }}
                  grade={state.grades[followUpGradeId(followUp.id)]}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function speakingTaskReady(task, state) {
  if (task.speakingMode === "vocab") {
    const total = (task.cards?.ask?.length || 0) + (task.cards?.answer?.length || 0);
    return total > 0 && Object.keys(state.speaking?.[task.id]?.turns || {}).length >= total;
  }
  if (task.speakingMode === "planning-chat") {
    const messages = state.speaking?.[task.id]?.chat?.messages || [];
    return messages.some((message) => message.role === "user");
  }
  if (!String(state.taskAnswers[task.id] || "").trim()) return false;
  return (state.followUps[task.id] || []).every((followUp) =>
    Boolean(String(state.followUpAnswers[task.id]?.[followUp.id] || "").trim())
  );
}

function WrittenView({ section, state, flow, onSpeak }) {
  return (
    <div className="exam-task-list">
      {section.tasks.map((task) => (
        <TaskView key={task.id} task={task} section={section} state={state} flow={flow} onSpeak={onSpeak} />
      ))}
    </div>
  );
}

function ExamRunner({ flow, onSpeak }) {
  const { exam, sectionIndex, state } = flow;
  const section = exam.sections[sectionIndex];
  const Icon = SECTION_ICONS[section.type] || ClipboardCheck;
  const isMcq = ["grammar", "listening", "reading"].includes(section.type);
  const graded = isMcq
    ? section.questions.every((question) => Boolean(state.answers[question.id]))
    : Array.isArray(section.tasks) &&
      section.tasks.every(
        (task) =>
          Boolean(state.grades[task.id]) &&
          (state.followUps[task.id] || []).every((followUp) =>
            Boolean(state.grades[`${task.id}::${followUp.id}`])
          )
      );

  function canSubmit() {
    if (isMcq) {
      const missing = section.questions.find((question) => !state.answers[question.id]);
      if (missing) {
        flow.setError("Hãy trả lời tất cả câu hỏi trong phần này trước khi tiếp tục.");
        return false;
      }
      return true;
    }
    const missing = section.tasks.find((task) => !speakingTaskReady(task, state));
    if (missing) {
      if (missing.speakingMode === "vocab") {
        flow.setError("Hãy hoàn thành cả 8 lượt thẻ từ trong Teil 1 trước khi nộp.");
      } else if (missing.speakingMode === "planning-chat") {
        flow.setError("Hãy nói ít nhất một câu trong Teil 3 trước khi nộp; không cần chốt lịch.");
      } else {
        flow.setError("Hãy trả lời đủ các nhiệm vụ trong phần này trước khi nộp.");
      }
      return false;
    }
    return true;
  }

  async function handlePrimary() {
    if (graded) {
      flow.nextSection();
      return;
    }
    if (!canSubmit()) return;
    if (isMcq) {
      flow.nextSection();
      return;
    }
    await flow.gradeSection(section);
  }

  return (
    <div className="exam-page">
      <div className="exam-runner-head">
        <button type="button" className="btn-secondary btn-small" onClick={flow.exitExam}>
          <ArrowLeft size={14} /> Đổi trình độ
        </button>
        <div className="exam-runner-title">
          <span className="exam-level-badge">{exam.levelId}</span>
          <span className="exam-format-badge">{getExamDifficulty(exam.difficulty).label}</span>
          <h1 className="section-title">{section.title}</h1>
        </div>
        <span className="exam-progress-label">
          Phần {sectionIndex + 1} / {exam.sections.length}
        </span>
      </div>

      <div className="exam-progress-track">
        {exam.sections.map((item, index) => (
          <span key={item.id} className={index <= sectionIndex ? "active" : ""} />
        ))}
      </div>

      <div className="exam-section-card">
        <div className="exam-section-intro">
          <div className="exam-section-icon"><Icon size={20} /></div>
          <div>
            <div className="exam-section-meta">
              <h2>{section.title}</h2>
              {section.badge && <span className="exam-format-badge">{section.badge}</span>}
            </div>
            <p>{section.description}</p>
          </div>
        </div>

        {flow.error && <div className="exam-error">{flow.error}</div>}
        {flow.generating && (
          <div className="exam-generating">
            <Sparkles size={16} /> AI đang tạo biến thể đề từ ngân hàng… Vui lòng đợi vài giây trước khi trả lời.
            Phần nào AI chưa tạo được sẽ dùng đề có sẵn trong ngân hàng.
          </div>
        )}

        <div className={flow.generating ? "exam-content-locked" : ""}>
          {section.type === "grammar" && <GrammarView section={section} state={state} onAnswer={flow.setMcqAnswer} />}
          {section.type === "listening" && <ListeningView section={section} state={state} onAnswer={flow.setMcqAnswer} onSpeak={onSpeak} />}
          {section.type === "reading" && <ReadingView section={section} state={state} onAnswer={flow.setMcqAnswer} />}
          {["writing", "speaking", "rewrite", "cards"].includes(section.type) && (
            <WrittenView section={section} state={state} flow={flow} onSpeak={onSpeak} />
          )}
        </div>

        <div className="exam-runner-foot">
          {sectionIndex > 0 && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => flow.setSectionIndex(sectionIndex - 1)}
            >
              <ArrowLeft size={16} /> Phần trước
            </button>
          )}
          <button type="button" className="btn-primary" disabled={flow.busy || flow.generating} onClick={handlePrimary}>
            {flow.busy ? "AI đang chấm…" : graded ? (sectionIndex === exam.sections.length - 1 ? "Xem kết quả" : "Tiếp tục") : isMcq ? "Nộp phần này" : "Chấm phần này"}
            {!flow.busy && <ArrowRight size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}

function ScoreTile({ title, score, weak }) {
  return (
    <div className={`exam-score-tile ${weak ? "weak" : ""}`}>
      <span>{title}</span>
      <strong>{score}<small>/25</small></strong>
      {weak && <span className="exam-weak-badge">Kỹ năng yếu</span>}
    </div>
  );
}

function ExamResult({ flow, actions }) {
  const result = flow.result;
  const { evaluation } = result;
  const level = getExamLevel(result.levelId);
  const weak = new Set(evaluation.weakSkills || []);

  const suggestions = [];
  if (!evaluation.grammar.passed) suggestions.push("Ôn lại ngữ pháp theo trình độ đã chọn, làm lại phần Grammatik 25 câu.");
  if (weak.has("Hören")) suggestions.push("Nghe lại các đoạn Hören trong bài này và đọc transcript ở phần chi tiết để đối chiếu.");
  if (weak.has("Lesen")) suggestions.push("Luyện đọc đoạn ngắn: đọc to, gạch chân thông tin thời gian, địa điểm và số lượng.");
  if (weak.has("Schreiben")) suggestions.push("Luyện viết SMS/Thư trong mục Luyện viết, chú ý đủ 3 ý của đề.");
  if (weak.has("Sprechen")) suggestions.push("Luyện nói theo chủ đề thẻ từ và phần thống nhất lịch trình để tăng phản xạ.");
  if (!suggestions.length) suggestions.push("Các kỹ năng đã ổn. Hãy thử trình độ tiếp theo để tiếp tục nâng lên.");

  return (
    <div className="exam-page">
      <div className={`exam-verdict ${evaluation.passed ? "passed" : "failed"}`}>
        <div className="exam-verdict-icon">
          {evaluation.passed ? <CheckCircle2 size={30} /> : <XCircle size={30} />}
        </div>
        <div>
          <div className="exam-eyebrow">
            KẾT QUẢ BÀI THI · {level?.label || result.levelId} · {getExamDifficulty(result.difficulty).label}
          </div>
          <h1 className="section-title">{evaluation.passed ? "Đỗ" : "Trượt"}</h1>
          <p>{evaluation.reason}</p>
        </div>
      </div>

      <div className="exam-result-grid">
        <div className="exam-result-panel">
          <h2>Grammatik · điểm riêng</h2>
          <p className="exam-muted">
            {evaluation.grammar.correct}/{GRAMMAR_TOTAL} câu đúng · cần {GRAMMAR_PASS} câu để đỗ phần này.
            Điểm này không cộng vào tổng 4 kỹ năng.
          </p>
          <div className={`exam-grammar-bar ${evaluation.grammar.passed ? "good" : "bad"}`}>
            <span style={{ width: `${(evaluation.grammar.correct / GRAMMAR_TOTAL) * 100}%` }} />
          </div>
          <strong className={evaluation.grammar.passed ? "exam-pass" : "exam-fail"}>
            {evaluation.grammar.passed ? "Đạt Grammatik" : "Chưa đạt Grammatik"}
          </strong>
        </div>

        {evaluation.type === "four-skills" ? (
          <div className="exam-result-panel">
            <h2>Tổng 4 kỹ năng</h2>
            <div className="exam-score-grid">
              <ScoreTile title="Hören" score={evaluation.skills.Hören || 0} weak={weak.has("Hören")} />
              <ScoreTile title="Lesen" score={evaluation.skills.Lesen || 0} weak={weak.has("Lesen")} />
              <ScoreTile title="Schreiben" score={evaluation.skills.Schreiben || 0} weak={weak.has("Schreiben")} />
              <ScoreTile title="Sprechen" score={evaluation.skills.Sprechen || 0} weak={weak.has("Sprechen")} />
            </div>
            <div className="exam-total-row">
              <span>Tổng cộng</span>
              <strong>{evaluation.total}/100</strong>
              <span>ngưỡng đỗ {SKILL_PASS_TOTAL}/100</span>
            </div>
            {["A2.2", "B1.1", "B1.2"].includes(result.levelId) && (
              <p className="exam-muted">Yêu cầu riêng: Sprechen tối thiểu {SPEAKING_MIN_FROM_A22}/25.</p>
            )}
          </div>
        ) : (
          <div className="exam-result-panel">
            <h2>Các bài luyện kỹ năng</h2>
            <div className="exam-score-grid">
              {Object.entries(evaluation.skills).map(([name, value]) => (
                <ScoreTile key={name} title={name} score={Number(typeof value === "object" ? value?.score || 0 : value || 0)} weak={weak.has(name)} />
              ))}
            </div>
            <p className="exam-muted">Trình độ A1 dùng điểm Grammatik làm điều kiện đỗ; các bài kỹ năng ở đây để bạn xem chi tiết lỗi và ôn tập.</p>
          </div>
        )}
      </div>

      <div className="exam-result-panel exam-suggestions">
        <h2><Lightbulb size={18} /> Gợi ý bài học cần ôn tập</h2>
        <ul>{suggestions.map((item, index) => <li key={index}>{item}</li>)}</ul>
        <div className="exam-suggestion-actions">
          <button type="button" className="btn-secondary btn-small" onClick={actions.showCards}>Đến Thẻ từ vựng</button>
          <button type="button" className="btn-secondary btn-small" onClick={actions.showWriting}>Đến Luyện viết</button>
          <button type="button" className="btn-secondary btn-small" onClick={actions.showSpeaking}>Đến Luyện nói</button>
        </div>
      </div>

      <div className="exam-result-panel">
        <h2>Chi tiết lỗi và đáp án mẫu</h2>
        <div className="exam-detail-list">
          {result.sections.map((section) => {
            if (isMcqDetail(section.type)) {
              const wrong = (section.questions || []).filter((question) => result.answers[question.id] !== question.answer);
              return (
                <div className="exam-detail" key={section.id}>
                  <h3>{section.title} · {section.correct}/{section.total} câu đúng</h3>
                  <div className="exam-error-list">
                    {wrong.slice(0, 5).map((question) => (
                      <div key={question.id}>
                        <German>{question.text}</German>
                        <p>Đáp án đúng: <German>{question.answer}</German></p>
                        <p className="exam-muted">{question.explanation}</p>
                      </div>
                    ))}
                    {wrong.length > 5 && <p className="exam-muted">… và {wrong.length - 5} câu khác.</p>}
                  </div>
                  {(section.clips || []).length > 0 && (
                    <div className="exam-transcripts">
                      <span className="exam-feedback-label">Transcript Hören · chỉ hiện ở trang kết quả</span>
                      {section.clips.map((clip, index) => (
                        <details className="exam-transcript" key={clip.id}>
                          <summary>{clip.part || `Đoạn ${index + 1}`}</summary>
                          <German>{clip.script}</German>
                        </details>
                      ))}
                    </div>
                  )}
                </div>
              );
            }
            return (
              <div className="exam-detail" key={section.id}>
                <h3>{section.title} · {section.score}/25</h3>
                {(section.items || []).map((item) => {
                  const grade = result.grades[item.id];
                  if (!grade) return null;
                  return (
                    <div className="exam-detail-item" key={item.id}>
                      <German className="exam-detail-prompt">{item.prompt}</German>
                      <p className="exam-muted">Bạn viết: <German>{item.answer}</German></p>
                      <GradeCard task={{ label: "Nhận xét của AI" }} grade={grade} />
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className="exam-result-actions">
        <button type="button" className="btn-primary" onClick={flow.startExam}>
          <RotateCcw size={16} /> Làm lại trình độ này
        </button>
        <button type="button" className="btn-secondary" onClick={flow.exitExam}>
          Chọn trình độ khác
        </button>
        <button type="button" className="btn-secondary" onClick={flow.exitExam}>
          <History size={16} /> Xem lịch sử bài thi
        </button>
      </div>
    </div>
  );
}

function isMcqDetail(type) {
  return type === "grammar" || type === "listening" || type === "reading";
}

export default function ExamPage({ flow, onSpeak = () => {}, actions }) {
  const firstRenderRef = useRef(true);
  useEffect(() => {
    // Không cuộn trang khi vừa tải lại và khôi phục bài đang làm / kết quả.
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    if (!flow.exam && !flow.result) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [flow.exam, flow.result]);

  if (flow.result) return <ExamResult flow={flow} actions={actions} />;
  if (!flow.exam) return <LevelPicker flow={flow} />;
  return <ExamRunner flow={flow} onSpeak={onSpeak} />;
}
