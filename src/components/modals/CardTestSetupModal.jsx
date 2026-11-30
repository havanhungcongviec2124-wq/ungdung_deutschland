import { ArrowLeft, ArrowRight, Check, History, Play } from "lucide-react";
import Modal from "../Modal";
import { AI_LEVELS } from "../../lib/aiSentence";
import { EXAM_DIFFICULTIES, getExamDifficulty } from "../../lib/examLevels";

export default function CardTestSetupModal({ flow, onBack, onClose }) {
  const cards = flow.sourceCards || [];
  const selectedCount = flow.selectedIds.length;
  const canStart =
    flow.selectionValid &&
    !flow.cardCountInvalid &&
    !flow.grammarCountInvalid &&
    !flow.questionCountInvalid;
  const difficultyLabel = getExamDifficulty(flow.difficulty).label;

  return (
    <Modal title="Chọn thẻ kiểm tra" onClose={onClose}>
      <div className="card-test-setup">
        <p className="muted">
          Bạn sẽ chọn thủ công các thẻ từ muốn kiểm tra, sau đó làm liên tiếp 5 phần: nhớ nghĩa, trắc
          nghiệm Đức → Việt, Grammatik, đặt câu và hỏi – đáp cùng AI.
        </p>

        {flow.hasSavedProgress && (
          <button type="button" className="card-test-resume" onClick={flow.resumeCardTest}>
            <History size={16} />
            <span>
              {flow.progress.finished
                ? "Xem lại bài kiểm tra trước đó"
                : `Tiếp tục bài trước (${flow.progress.cards.length} thẻ · phần ${
                    flow.progress.stage + 1
                  }/5)`}
            </span>
            <ArrowRight size={16} />
          </button>
        )}

        <div className="card-test-count-grid">
          <div className="study-limit-field">
            <div className="study-limit-heading">
              <label htmlFor="card-test-card-count">Số thẻ muốn kiểm tra</label>
            </div>
            <div className="study-limit-control">
              <input
                id="card-test-card-count"
                type="number"
                min="1"
                max={cards.length}
                value={flow.cardCountInput}
                onChange={(event) => flow.setCardCount(event.target.value)}
              />
              <span>/ {cards.length} thẻ</span>
            </div>
            <small className={flow.cardCountInvalid ? "study-limit-error" : ""}>
              {flow.cardCountInvalid
                ? `Nhập số từ 1 đến ${cards.length}.`
                : `Chọn đúng ${flow.cardCountValue} thẻ ở danh sách bên dưới.`}
            </small>
          </div>

          <div className="study-limit-field">
            <div className="study-limit-heading">
              <label htmlFor="card-test-grammar-count">Số câu Grammatik</label>
            </div>
            <div className="study-limit-control">
              <input
                id="card-test-grammar-count"
                type="number"
                min="1"
                max="25"
                value={flow.grammarCountInput}
                onChange={(event) => flow.setGrammarCount(event.target.value)}
              />
              <span>1 – 25 câu</span>
            </div>
            <small className={flow.grammarCountInvalid ? "study-limit-error" : ""}>
              AI tạo theo trình độ và độ khó bạn chọn.
            </small>
          </div>

          <div className="study-limit-field">
            <div className="study-limit-heading">
              <label htmlFor="card-test-question-count">Số câu hỏi đáp</label>
            </div>
            <div className="study-limit-control">
              <input
                id="card-test-question-count"
                type="number"
                min="1"
                max="20"
                value={flow.questionCountInput}
                onChange={(event) => flow.setQuestionCount(event.target.value)}
              />
              <span>1 – 20 câu</span>
            </div>
            <small className={flow.questionCountInvalid ? "study-limit-error" : ""}>
              AI hỏi, bạn trả lời bằng tiếng Đức theo trình độ đã chọn.
            </small>
          </div>
        </div>

        <div className="card-test-pick-head">
          <strong>
            Chọn thẻ bạn muốn kiểm tra ({selectedCount}/{flow.cardCountValue})
          </strong>
          <button type="button" className="study-limit-all" onClick={flow.selectQuickCards}>
            Chọn nhanh {flow.cardCountValue} thẻ đầu
          </button>
        </div>
        <div className="card-test-card-list">
          {cards.map((card) => {
            const active = flow.selectedIds.includes(card.id);
            return (
              <label key={card.id} className={`card-test-pick ${active ? "active" : ""}`}>
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => flow.toggleCard(card.id)}
                />
                <span className="card-test-pick-word">
                  <strong>{card.front}</strong>
                  {card.plural && <small>{card.plural}</small>}
                </span>
                <span className="card-test-pick-meaning">{card.back}</span>
              </label>
            );
          })}
        </div>

        <div className="card-test-config-title">Chọn trình độ tiếng Đức</div>
        <div className="ai-level-list card-test-level-list" role="radiogroup" aria-label="Trình độ tiếng Đức">
          {AI_LEVELS.map((item) => (
            <label
              key={item.id}
              className={`ai-level-option ${flow.level === item.id ? "active" : ""}`}
            >
              <input
                type="radio"
                name="card-test-level"
                value={item.id}
                checked={flow.level === item.id}
                onChange={() => flow.setLevel(item.id)}
              />
              <span className="ai-level-copy">
                <strong>
                  <span className="ai-level-badge">{item.id}</span> {item.label}
                </strong>
                <small>{item.description}</small>
              </span>
            </label>
          ))}
        </div>

        <div className="card-test-config-title">Chọn độ khó đề</div>
        <div className="card-test-difficulty-grid">
          {EXAM_DIFFICULTIES.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`card-test-difficulty ${
                flow.difficulty === item.id ? "active" : ""
              }`}
              onClick={() => flow.setDifficulty(item.id)}
            >
              <strong>{item.label}</strong>
              <small>{item.description}</small>
            </button>
          ))}
        </div>

        <p className="card-test-setup-note">
          Bạn đã chọn <strong>{flow.level}</strong> · <strong>{difficultyLabel}</strong>. AI chỉ tạo đề
          và chấm điểm sau khi bạn bấm “Bắt đầu làm bài”.
        </p>

        <div className="card-test-setup-actions">
          <button type="button" className="btn-secondary" onClick={onBack}>
            <ArrowLeft size={16} /> Quay lại
          </button>
          <button type="button" className="btn-primary" disabled={!canStart} onClick={flow.startCardTest}>
            {canStart ? <Play size={16} /> : <Check size={16} />} Bắt đầu làm bài
          </button>
        </div>
      </div>
    </Modal>
  );
}
