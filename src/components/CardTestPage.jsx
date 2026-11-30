import { useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageCircle,
  PenLine,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  X,
  XCircle,
} from "lucide-react";
import { normalizeQuizAnswer } from "../lib/appData";
import { AI_LEVELS } from "../lib/aiSentence";
import { CARD_TEST_STAGES } from "../lib/cardTestStorage";
import { getExamDifficulty } from "../lib/examLevels";

function StageIntro({ icon, title, description, badge }) {
  return (
    <div className="exam-section-intro">
      <div className="exam-section-icon">{icon}</div>
      <div>
        <div className="exam-section-meta">
          <h2>{title}</h2>
          {badge && <span className="exam-format-badge">{badge}</span>}
        </div>
        <p>{description}</p>
      </div>
    </div>
  );
}

function MiniNav({ index, total, onPrev, onNext, prevLabel = "Trước", nextLabel = "Tiếp" }) {
  return (
    <div className="card-test-mini-nav">
      <button type="button" className="btn-small btn-secondary" disabled={index <= 0} onClick={onPrev}>
        <ArrowLeft size={14} /> {prevLabel}
      </button>
      <span>
        {index + 1} / {total}
      </span>
      <button
        type="button"
        className="btn-small btn-secondary"
        disabled={index >= total - 1}
        onClick={onNext}
      >
        {nextLabel} <ArrowRight size={14} />
      </button>
    </div>
  );
}

function ReviewStage({ flow, onSpeak }) {
  const { progress } = flow;
  const card = progress.cards[progress.reviewIndex];
  if (!card) return null;
  const answered = progress.reviewAnswers[card.id] !== undefined;

  return (
    <>
      <StageIntro
        icon={<RotateCcw size={20} />}
        title="Nhớ nghĩa từ vựng"
        description="Xem mặt tiếng Đức, tự nhớ nghĩa rồi nhấn vào thẻ để kiểm tra. Đánh giá trước khi chuyển sang trắc nghiệm."
        badge={`${Object.keys(progress.reviewAnswers).length}/${progress.cards.length} thẻ`}
      />

      <div className="study-content study-flashcard">
        <div className="study-stage">
          <div className="eyebrow">HÃY NHỚ LẠI TỪ NÀY</div>
          <div
            className={`flip-card ${progress.flipped ? "is-flipped" : ""}`}
            onClick={() => flow.setReviewFlipped(!progress.flipped)}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === "Enter") flow.setReviewFlipped(!progress.flipped);
            }}
          >
            <div className="flip-inner">
              <div className="flip-face flip-front">
                <span className="vocab-language">DEUTSCH</span>
                <div className="flip-word-row">
                  <strong>{card.front}</strong>
                  <button
                    type="button"
                    className="voice-button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSpeak(card.front);
                    }}
                    aria-label={`Phát âm ${card.front}`}
                  >
                    <Volume2 size={18} />
                  </button>
                </div>
                {card.plural && <small>{card.plural}</small>}
                <span className="flip-hint">
                  <RotateCcw size={15} /> Nhấn để xem nghĩa
                </span>
              </div>
              <div className="flip-face flip-back">
                <span className="vocab-language">TIẾNG VIỆT</span>
                <strong>{card.back}</strong>
                {card.note && <small>{card.note}</small>}
                <span className="flip-hint">
                  <RotateCcw size={15} /> Nhấn để quay lại
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="study-panel">
          <p className="study-instruction">
            {progress.flipped ? "Bạn có nhớ từ này không?" : "Hãy thử nhớ nghĩa trước khi lật thẻ."}
          </p>
          <div className="answer-actions">
            <button type="button" className="answer-no" onClick={() => flow.answerReview(false)}>
              <XCircle size={19} /> Chưa thuộc
            </button>
            <button type="button" className="answer-yes" onClick={() => flow.answerReview(true)}>
              <CheckCircle2 size={19} /> Đã thuộc
            </button>
          </div>
          {answered && (
            <p className="card-test-answered">
              {progress.reviewAnswers[card.id] ? "Bạn đã đánh giá: đã thuộc." : "Bạn đã đánh giá: cần ôn lại."}
            </p>
          )}
        </div>
      </div>

      <MiniNav
        index={progress.reviewIndex}
        total={progress.cards.length}
        onPrev={() => flow.goToReviewIndex(progress.reviewIndex - 1)}
        onNext={() => flow.goToReviewIndex(progress.reviewIndex + 1)}
        prevLabel="Thẻ trước"
        nextLabel="Thẻ sau"
      />
    </>
  );
}

function MeaningStage({ flow, onSpeak }) {
  const { progress } = flow;
  const card = progress.cards[progress.meaning.index];
  if (!card) return null;
  const options = progress.meaning.options[card.id]?.length
    ? progress.meaning.options[card.id]
    : [card.back];
  const selected = progress.meaning.answers[card.id];
  const isCorrect = selected !== undefined && normalizeQuizAnswer(selected) === normalizeQuizAnswer(card.back);

  return (
    <>
      <StageIntro
        icon={<MessageCircle size={20} />}
        title="Trắc nghiệm Đức → Việt"
        description="Chọn nghĩa tiếng Việt đúng cho từ tiếng Đức. Bạn có thể nghe phát âm lại thẻ từ."
        badge="KHÔNG DÙNG AI"
      />

      <div className="quiz-prompt card-test-prompt">
        <span className="vocab-language">DEUTSCH</span>
        <div className="quiz-question-row">
          <strong className="card-test-german">{card.front}</strong>
          <button
            type="button"
            className="voice-button"
            onClick={() => onSpeak(card.front)}
            aria-label={`Phát âm ${card.front}`}
          >
            <Volume2 size={18} />
          </button>
        </div>
        {card.plural && <small>{card.plural}</small>}
      </div>

      <div className="quiz-options">
        {options.map((option) => {
          const correct = normalizeQuizAnswer(option) === normalizeQuizAnswer(card.back);
          const stateClass =
            selected === undefined ? "" : correct ? " correct" : option === selected ? " incorrect" : "";
          return (
            <button
              type="button"
              key={option}
              className={`quiz-option${stateClass}`}
              disabled={selected !== undefined}
              onClick={() => flow.chooseMeaningAnswer(option)}
            >
              {option}
            </button>
          );
        })}
      </div>

      {selected !== undefined && (
        <div className={`quiz-feedback ${isCorrect ? "correct" : "incorrect"}`}>
          {isCorrect ? (
            "Chính xác!"
          ) : (
            <>
              Chưa chính xác. Đáp án đúng: <strong>{card.back}</strong>
            </>
          )}
        </div>
      )}

      <MiniNav
        index={progress.meaning.index}
        total={progress.cards.length}
        onPrev={() => flow.goToMeaningIndex(progress.meaning.index - 1)}
        onNext={() => flow.goToMeaningIndex(progress.meaning.index + 1)}
        prevLabel="Câu trước"
        nextLabel="Câu sau"
      />
    </>
  );
}

function GrammarStage({ flow }) {
  const { grammar } = flow.progress;

  if (grammar.loading || (!grammar.generated && !grammar.questions.length)) {
    return (
      <div className="exam-generating">
        <Loader2 size={18} className="spin" />
        <span>
          AI đang tạo {flow.progress.setup.grammarCount} câu Grammatik theo trình độ{" "}
          {flow.progress.setup.level} và độ khó {getExamDifficulty(flow.progress.setup.difficulty).label}.
          Nếu AI bận, bài sẽ dùng ngân hàng đề có sẵn.
        </span>
      </div>
    );
  }

  const question = grammar.questions[grammar.index];
  if (!question) {
    return (
      <div className="exam-error">
        Chưa có câu Grammatik. Bạn quay lại phần trước rồi vào lại để tạo đề.
      </div>
    );
  }
  const selected = grammar.answers[question.id];
  const isCorrect = selected !== undefined && selected === question.answer;

  return (
    <>
      <StageIntro
        icon={<Sparkles size={20} />}
        title="Grammatik trắc nghiệm"
        description="Đề được tạo theo trình độ tiếng Đức và độ khó bạn đã chọn. Giải thích hiện ngay sau mỗi câu."
        badge={grammar.aiGenerated ? "AI · ĐỘ KHÓ ĐÃ CHỌN" : "NGÂN HÀNG ĐỀ"}
      />
      {grammar.error && <div className="exam-error">{grammar.error}</div>}

      <div className="exam-question">
        <div className="exam-question-head">
          <span className="exam-question-number">CÂU {grammar.index + 1}</span>
          <strong className="card-test-german">{question.text}</strong>
        </div>
        <div className="exam-options">
          {question.options.map((option, index) => {
            const correct = option === question.answer;
            const active = selected === option;
            const stateClass = selected === undefined ? "" : correct ? " correct" : active ? " incorrect" : "";
            return (
              <button
                type="button"
                key={`${question.id}-${option}`}
                className={`exam-option${stateClass}`}
                disabled={selected !== undefined}
                onClick={() => flow.chooseGrammarAnswer(option)}
              >
                <span className="exam-option-key">{String.fromCharCode(65 + index)}</span>
                <span className="card-test-german">{option}</span>
              </button>
            );
          })}
        </div>
        {selected !== undefined && (
          <div className={`quiz-feedback ${isCorrect ? "correct" : "incorrect"}`}>
            {isCorrect ? (
              <>
                Chính xác! {question.explanation || "Bạn đã chọn đúng cấu trúc ngữ pháp."}
              </>
            ) : (
              <>
                Chưa chính xác. Đáp án đúng: <strong>{question.answer}</strong>.{" "}
                {question.explanation || "Hãy xem lại cấu trúc ngữ pháp của câu này."}
              </>
            )}
          </div>
        )}
      </div>

      <MiniNav
        index={grammar.index}
        total={grammar.questions.length}
        onPrev={() => flow.goToGrammarIndex(grammar.index - 1)}
        onNext={() => flow.goToGrammarIndex(grammar.index + 1)}
        prevLabel="Câu trước"
        nextLabel="Câu sau"
      />
    </>
  );
}

function SentencesStage({ flow }) {
  const { sentences, cards, setup } = flow.progress;
  return (
    <>
      <StageIntro
        icon={<PenLine size={20} />}
        title="Đặt câu với thẻ từ"
        description="Mỗi thẻ có thể có một hoặc nhiều câu. Nhấn dấu + ngay ô nhập để thêm câu mới; AI sẽ chấm từng câu theo trình độ bạn chọn."
        badge={`${setup.level} · ${getExamDifficulty(setup.difficulty).label}`}
      />
      {sentences.error && <div className="exam-error">{sentences.error}</div>}

      <div className="card-test-sentence-list">
        {cards.map((card) => {
          const rows = sentences.drafts[card.id] || [""];
          const grades = sentences.grades[card.id] || [];
          return (
            <div className="card-test-sentence-card" key={card.id}>
              <div className="card-test-card-title">
                <strong className="card-test-german">{card.front}</strong>
                <span>{card.back}</span>
              </div>
              {rows.map((draft, index) => {
                const grade = grades[index];
                return (
                  <div className="card-test-sentence-field" key={`${card.id}-${index}`}>
                    <div className="card-test-sentence-row">
                      <input
                        type="text"
                        value={draft}
                        placeholder="Ein Satz auf Deutsch …"
                        onChange={(event) => flow.updateSentenceDraft(card.id, index, event.target.value)}
                      />
                      <button
                        type="button"
                        className="card-test-plus"
                        title="Thêm câu mới"
                        aria-label="Thêm câu mới"
                        onClick={() => flow.addSentenceDraft(card.id)}
                      >
                        <Plus size={17} />
                      </button>
                      {rows.length > 1 && (
                        <button
                          type="button"
                          className="card-test-remove"
                          title="Xóa câu này"
                          aria-label="Xóa câu này"
                          onClick={() => flow.removeSentenceDraft(card.id, index)}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                    {grade && (
                      <div className={`exam-grade ${grade.correct ? "" : "weak"}`}>
                        <div className="exam-grade-head">
                          <strong>
                            Câu {index + 1} · {grade.correct ? "Đúng" : "Cần sửa"}
                          </strong>
                          <span className="exam-grade-score">
                            {grade.score}/{grade.maxScore}
                          </span>
                        </div>
                        {grade.corrected && grade.corrected !== grade.sentence && (
                          <div className="exam-feedback-block">
                            <span className="exam-feedback-label">Câu nên viết</span>
                            <span className="exam-feedback-german card-test-german">{grade.corrected}</span>
                          </div>
                        )}
                        <p className="exam-feedback-text">{grade.explanation}</p>
                        {grade.tips?.length > 0 && (
                          <ul className="card-test-tips">
                            {grade.tips.map((tip, tipIndex) => (
                              <li key={tipIndex}>{tip}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="btn-primary card-test-grade-button"
        disabled={sentences.loading}
        onClick={flow.gradeSentences}
      >
        {sentences.loading ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
        {sentences.loading ? "AI đang chấm câu của bạn…" : "Gửi AI chấm điểm"}
      </button>
    </>
  );
}

function QaStage({ flow }) {
  const { qa } = flow.progress;

  if (qa.loading || (!qa.generated && !qa.questions.length)) {
    return (
      <div className="exam-generating">
        <Loader2 size={18} className="spin" />
        <span>
          AI đang tạo {flow.progress.setup.questionCount} câu hỏi theo trình độ{" "}
          {flow.progress.setup.level} và độ khó {getExamDifficulty(flow.progress.setup.difficulty).label}…
        </span>
      </div>
    );
  }

  const question = qa.questions[qa.index];
  if (!question) {
    return <div className="exam-error">Chưa có câu hỏi. Bạn vào lại phần này để AI tạo câu hỏi.</div>;
  }
  const card = flow.progress.cards.find((item) => item.id === question.cardId) || flow.progress.cards[0];
  const answer = qa.answers[question.id] || "";
  const grade = qa.grades[question.id];
  const grading = qa.gradingId === question.id;

  return (
    <>
      <StageIntro
        icon={<MessageCircle size={20} />}
        title="Hỏi – đáp cùng AI"
        description="AI hỏi bằng tiếng Đức theo trình độ đã chọn. Bạn gõ câu trả lời bằng tiếng Đức rồi gửi để AI chấm ngay."
        badge={qa.aiGenerated ? "CÂU HỎI AI" : "ĐỀ DỰ PHÒNG"}
      />
      {qa.error && <div className="exam-error">{qa.error}</div>}

      <div className="card-test-qa-card">
        <div className="card-test-qa-head">
          <span className="exam-question-number">CÂU {qa.index + 1}</span>
          <span className="vocab-language">DEUTSCH</span>
        </div>
        <strong className="card-test-german card-test-question">{question.question}</strong>
        {question.translation && <p className="card-test-translation">{question.translation}</p>}
        {question.hint && <p className="card-test-hint">Gợi ý: {question.hint}</p>}
        {card?.front && <p className="card-test-context">Từ liên quan: {card.front}</p>}

        <textarea
          className="exam-textarea"
          value={answer}
          placeholder="Schreiben Sie Ihre Antwort auf Deutsch …"
          onChange={(event) => flow.updateAnswer(question.id, event.target.value)}
        />

        <div className="card-test-qa-actions">
          <button
            type="button"
            className="btn-primary"
            disabled={grading || !answer.trim()}
            onClick={() => flow.gradeQuestion(question.id)}
          >
            {grading ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
            {grading ? "AI đang chấm…" : "Gửi câu trả lời"}
          </button>
          {grade && (
            <span className={grade.correct ? "card-test-answer-good" : "card-test-answer-weak"}>
              {grade.correct ? "Bạn trả lời đúng" : "Bạn cần sửa thêm"}
            </span>
          )}
        </div>

        {grade && (
          <div className={`exam-grade ${grade.correct ? "" : "weak"}`}>
            <div className="exam-grade-head">
              <strong>Nhận xét của AI</strong>
              <span className="exam-grade-score">
                {grade.score}/{grade.maxScore}
              </span>
            </div>
            {grade.corrected && grade.corrected !== answer.trim() && (
              <div className="exam-feedback-block">
                <span className="exam-feedback-label">Câu gợi ý</span>
                <span className="exam-feedback-german card-test-german">{grade.corrected}</span>
              </div>
            )}
            <p className="exam-feedback-text">{grade.explanation}</p>
          </div>
        )}
      </div>

      <MiniNav
        index={qa.index}
        total={qa.questions.length}
        onPrev={() => flow.goToQaIndex(qa.index - 1)}
        onNext={() => flow.goToQaIndex(qa.index + 1)}
        prevLabel="Câu trước"
        nextLabel="Câu sau"
      />
    </>
  );
}

function CardTestResult({ flow }) {
  const { progress, summary } = flow;
  const level = AI_LEVELS.find((item) => item.id === progress.setup.level);
  const difficulty = getExamDifficulty(progress.setup.difficulty);

  return (
    <div className="card-test-screen">
      <div className="study-header">
        <button type="button" className="btn-secondary" onClick={flow.exitCardTest}>
          <X size={17} /> Kết thúc
        </button>
        <span>KẾT QUẢ KIỂM TRA THẺ TỪ · {progress.setup.level}</span>
        <strong>{summary.overall}/100</strong>
      </div>

      <div className="exam-verdict passed">
        <div className="exam-verdict-icon">
          <CheckCircle2 size={28} />
        </div>
        <div>
          <h2 className="section-title">Bạn đã hoàn thành 5 phần kiểm tra</h2>
          <p>
            {progress.cards.length} thẻ đã chọn · {level?.label || progress.setup.level} · độ khó{" "}
            {difficulty.label}. Điểm tổng hợp là trung bình của các phần đã làm; bạn có thể làm lại bất kỳ
            lúc nào.
          </p>
        </div>
      </div>

      <div className="card-test-result-grid">
        {summary.stages.map((stage) => (
          <div className="exam-score-tile" key={stage.id}>
            <span>{stage.label}</span>
            <strong>{stage.percent}%</strong>
            <small>{stage.detail}</small>
            <div className="exam-grammar-bar">
              <span style={{ width: `${stage.percent}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="exam-result-actions">
        <button type="button" className="btn-primary" onClick={flow.restartCardTest}>
          <RotateCcw size={16} /> Kiểm tra thẻ khác
        </button>
        <button type="button" className="btn-secondary" onClick={flow.exitCardTest}>
          Về thẻ từ vựng
        </button>
      </div>
    </div>
  );
}

export default function CardTestPage({ flow, onSpeak }) {
  const { progress } = flow;

  useEffect(() => {
    if (
      progress.finished ||
      progress.stage !== 2 ||
      progress.grammar.generated ||
      progress.grammar.loading
    ) {
      return;
    }
    flow.generateGrammar();
  }, [progress.finished, progress.stage, progress.grammar.generated, progress.grammar.loading]);

  useEffect(() => {
    if (
      progress.finished ||
      progress.stage !== 4 ||
      progress.qa.generated ||
      progress.qa.loading
    ) {
      return;
    }
    flow.generateQuestions();
  }, [progress.finished, progress.stage, progress.qa.generated, progress.qa.loading]);

  if (!progress.cards.length) {
    return (
      <div className="card-test-screen">
        <div className="exam-error">Chưa có bài kiểm tra thẻ từ nào.</div>
        <button type="button" className="btn-primary" onClick={flow.restartCardTest}>
          Chọn thẻ để kiểm tra
        </button>
      </div>
    );
  }

  if (progress.finished) return <CardTestResult flow={flow} />;

  const stageIndex = progress.stage;
  const activeStage = CARD_TEST_STAGES[stageIndex];
  const nextLocked =
    (stageIndex === 2 && (!progress.grammar.generated || progress.grammar.loading)) ||
    (stageIndex === 4 && (!progress.qa.generated || progress.qa.loading));

  function handleNext() {
    if (stageIndex === 1) return flow.nextMeaning();
    if (stageIndex === 2) return flow.nextGrammar();
    if (stageIndex === 4) return flow.finishCardTest();
    return flow.goToStage(stageIndex + 1);
  }

  let nextLabel = "Phần tiếp theo";
  if (stageIndex === 0) nextLabel = "Sang trắc nghiệm";
  if (stageIndex === 1 && progress.meaning.index < progress.cards.length - 1) nextLabel = "Câu tiếp theo";
  if (stageIndex === 1 && progress.meaning.index === progress.cards.length - 1) nextLabel = "Sang Grammatik";
  if (stageIndex === 2 && progress.grammar.index < progress.grammar.questions.length - 1) {
    nextLabel = "Câu tiếp theo";
  }
  if (stageIndex === 2 && progress.grammar.index === progress.grammar.questions.length - 1) {
    nextLabel = "Sang đặt câu";
  }
  if (stageIndex === 3) nextLabel = "Sang hỏi – đáp";
  if (stageIndex === 4) nextLabel = "Xem kết quả";

  return (
    <div className="card-test-screen">
      <div className="study-header">
        <button type="button" className="btn-secondary" onClick={flow.exitCardTest}>
          <X size={17} /> Kết thúc
        </button>
        <span>
          KIỂM TRA THẺ TỪ · {progress.setup.level} · {getExamDifficulty(progress.setup.difficulty).label}
        </span>
        <strong>
          {stageIndex + 1} / {CARD_TEST_STAGES.length}
        </strong>
      </div>

      <div className="exam-progress-track">
        {CARD_TEST_STAGES.map((stage, index) => (
          <span key={stage.id} className={index <= stageIndex ? "active" : ""} />
        ))}
      </div>

      <div className="card-test-stage-nav">
        {CARD_TEST_STAGES.map((stage, index) => (
          <button
            type="button"
            key={stage.id}
            className={index === stageIndex ? "active" : ""}
            onClick={() => flow.goToStage(index)}
          >
            <span>{index + 1}</span>
            {stage.short}
          </button>
        ))}
      </div>

      <div className="exam-section-card">
        {stageIndex === 0 && <ReviewStage flow={flow} onSpeak={onSpeak} />}
        {stageIndex === 1 && <MeaningStage flow={flow} onSpeak={onSpeak} />}
        {stageIndex === 2 && <GrammarStage flow={flow} />}
        {stageIndex === 3 && <SentencesStage flow={flow} />}
        {stageIndex === 4 && <QaStage flow={flow} />}

        <div className="exam-runner-foot">
          <button
            type="button"
            className="btn-secondary"
            disabled={stageIndex === 0}
            onClick={() => flow.goToStage(stageIndex - 1)}
          >
            <ArrowLeft size={16} /> Phần trước
          </button>
          <button type="button" className="btn-primary" disabled={nextLocked} onClick={handleNext}>
            {nextLocked ? <Loader2 size={16} className="spin" /> : null}
            {nextLabel} <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
