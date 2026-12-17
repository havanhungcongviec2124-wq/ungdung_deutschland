import { ArrowLeft, CheckCircle2, RotateCcw, XCircle } from "lucide-react";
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

      {session.checked && (
        <div className="table-test-result">
          <strong>
            Kết quả: {result.correct}/{result.total}
          </strong>
          <span className="muted">
            {" "}
            ({result.total ? Math.round((result.correct / result.total) * 100) : 0}% đúng)
          </span>
        </div>
      )}

      <div className="table-test-wrap">
        <table className="table-test-table">
          <thead>
            <tr>
              <th className="table-test-index">#</th>
              <th>{leftLabel}</th>
              <th>{rightLabel}</th>
              {session.checked && <th>Kết quả</th>}
            </tr>
          </thead>
          <tbody>
            {session.cards.map((card, index) => {
              const prompt = isViToDe ? card.back : card.front;
              const expected = isViToDe ? card.front : card.back;
              const value = session.answers[card.id] || "";
              const correct = isTableAnswerCorrect(value, expected, session.direction);
              return (
                <tr key={card.id} className={session.checked ? (correct ? "is-correct" : "is-wrong") : ""}>
                  <td className="table-test-index">{index + 1}</td>
                  <td className="table-test-prompt">{prompt}</td>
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
JS
