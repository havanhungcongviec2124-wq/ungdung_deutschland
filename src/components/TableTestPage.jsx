import { ArrowLeft, CheckCircle2, Loader2, RotateCcw, Sparkles, XCircle } from "lucide-react";
import { isTableAnswerCorrect } from "../hooks/useTableTest";

export default function TableTestPage({ flow, folderName }) {
  const { session, result } = flow;
  if (!session) {
    return (
      <section className="card-test-page">
        <div className="page-heading">
          <div>
            <div className="eyebrow">KIỂM TRA DẠNG BẢNG</div>
            <h1>Chưa có bài kiểm tra</h1>
            <p>Hãy chọn kiểu kiểm tra và mở “Kiểm tra theo dạng bảng”.</p>
          </div>
        </div>
      </section>
    );
  }

  const isViToDe = session.direction === "vi-to-de";
  const leftLabel = isViToDe ? "Tiếng Việt" : "Tiếng Đức";
  const rightLabel = isViToDe ? "Tiếng Đức (bạn nhập)" : "Tiếng Việt (bạn nhập)";

  return (
    <section className="card-test-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">KIỂM TRA DẠNG BẢNG</div>
          <h1>{isViToDe ? "Việt → Đức" : "Đức → Việt"}</h1>
          <p>
            {folderName || "Thư mục"} · {session.cards.length} thẻ. Không phân biệt hoa/thường.
          </p>
        </div>
        <div className="heading-actions">
          <button type="button" className="btn-secondary" onClick={flow.exit}>
            <ArrowLeft size={16} /> Quay lại
          </button>
          <button type="button" className="btn-secondary" onClick={flow.resetAnswers}>
            <RotateCcw size={16} /> Làm lại
          </button>
          {!session.checked ? (
            <button type="button" className="btn-primary" onClick={flow.check}>
              <CheckCircle2 size={16} /> Chấm điểm
            </button>
          ) : null}
        </div>
      </div>

      <div className="table-test-toolbar">
        <div className="table-test-toolbar-left">
          {session.checked ? (
            <div className="table-test-result inline">
              <strong>
                Kết quả: {result.correct}/{result.total}
              </strong>
              <span className="muted">
                {" "}
                ({result.total ? Math.round((result.correct / result.total) * 100) : 0}% đúng)
              </span>
            </div>
          ) : (
            <span className="muted">Bạn có thể điền rồi bấm “AI chấm tất cả câu”.</span>
          )}
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={flow.gradeAllSentences}
          disabled={session.gradingAll}
        >
          {session.gradingAll ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
          {session.gradingAll ? "AI đang chấm..." : "AI chấm tất cả câu"}
        </button>
      </div>

      <div className="table-test-wrap">
        <table className="table-test-table">
          <thead>
            <tr>
              <th className="table-test-index">#</th>
              <th>{leftLabel}</th>
              <th>{rightLabel}</th>
              <th>Đặt câu với từ tiếng Đức (AI chấm)</th>
              {session.checked && <th>Kết quả</th>}
            </tr>
          </thead>
          <tbody>
            {session.cards.map((card, index) => {
              const prompt = isViToDe ? card.back : card.front;
              const expected = isViToDe ? card.front : card.back;
              const value = session.answers[card.id] || "";
              const sentence = session.sentences?.[card.id] || "";
              const grade = session.sentenceGrades?.[card.id] || {};
              const correct = isTableAnswerCorrect(value, expected, session.direction);
              return (
                <tr key={card.id} className={session.checked ? (correct ? "is-correct" : "is-wrong") : ""}>
                  <td className="table-test-index">{index + 1}</td>
                  <td className="table-test-prompt">
                    <div>{prompt}</div>
                    {!isViToDe && card.plural ? <small className="muted">{card.plural}</small> : null}
                  </td>
                  <td>
                    <input
                      type="text"
                      className="table-test-input"
                      value={value}
                      onChange={(event) => flow.setAnswer(card.id, event.target.value)}
                      placeholder={isViToDe ? "Nhập từ tiếng Đức..." : "Nhập nghĩa tiếng Việt..."}
                      disabled={session.checked}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </td>
                  <td className="table-test-sentence-cell">
                    <div className="table-test-sentence-wrap">
                      <div className="table-test-sentence-word">
                        Từ: <strong>{card.front}</strong>
                      </div>
                      <textarea
                        className="table-test-sentence-input"
                        value={sentence}
                        onChange={(event) => flow.setSentence(card.id, event.target.value)}
                        placeholder={`Đặt câu tiếng Đức có từ "${card.front}"...`}
                        rows={2}
                        spellCheck={false}
                      />
                      <div className="table-test-sentence-actions">
                        <button
                          type="button"
                          className="btn-small btn-secondary"
                          onClick={() => flow.gradeSentence(card)}
                          disabled={grade.loading || !sentence.trim()}
                        >
                          {grade.loading ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
                          {grade.loading ? "Đang chấm..." : "AI chấm câu"}
                        </button>
                        {grade.stale && !grade.loading && grade.correct !== undefined && (
                          <span className="muted table-test-stale">Câu đã sửa, bấm chấm lại.</span>
                        )}
                      </div>
                      {grade.error && <div className="table-test-grade-error">{grade.error}</div>}
                      {!grade.loading && grade.correct === true && (
                        <div className="table-test-grade ok">
                          <span className="table-test-ok"><CheckCircle2 size={15} /> Đúng</span>
                          {grade.explanation ? <p>{grade.explanation}</p> : null}
                          {grade.corrected && grade.corrected !== sentence.trim() ? (
                            <p><strong>Câu đúng:</strong> {grade.corrected}</p>
                          ) : null}
                        </div>
                      )}
                      {!grade.loading && grade.correct === false && (
                        <div className="table-test-grade bad">
                          <span className="table-test-bad-inline"><XCircle size={15} /> Chưa đúng</span>
                          {grade.explanation ? <p>{grade.explanation}</p> : null}
                          {grade.corrected ? <p><strong>Câu gợi ý:</strong> {grade.corrected}</p> : null}
                        </div>
                      )}
                    </div>
                  </td>
                  {session.checked && (
                    <td className="table-test-feedback">
                      {correct ? (
                        <span className="table-test-ok"><CheckCircle2 size={16} /> Đúng</span>
                      ) : (
                        <span className="table-test-bad">
                          <XCircle size={16} /> Sai
                          <small>Đáp án: {expected}</small>
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
