import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Languages, Loader2, Sparkles, XCircle } from "lucide-react";
import { AI_LEVELS } from "../lib/aiSentence";
import { EXAM_DIFFICULTIES, getExamDifficulty } from "../lib/examLevels";

export default function TranslationPage({ flow }) {
  const {
    level, setLevel, difficulty, setDifficulty, direction, setDirection,
    topic, setTopic, requirement, setRequirement,
    loading, error, gradingAll, session, generate, setAnswer, gradeOne, gradeAll,
    folders, selectedFolderIds, selectedFolders, vocabulary, toggleFolder,
  } = flow;

  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const folderMenuRef = useRef(null);

  useEffect(() => {
    if (!folderMenuOpen) return undefined;
    function handlePointerDown(event) {
      if (!folderMenuRef.current?.contains(event.target)) setFolderMenuOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [folderMenuOpen]);

  const sourceLabel = direction === "vi-to-de" ? "Tiếng Việt" : "Tiếng Đức";
  const targetLabel = direction === "vi-to-de" ? "Tiếng Đức" : "Tiếng Việt";
  const folderTriggerLabel = selectedFolders.length === 0
    ? "Chọn thư mục từ vựng..."
    : selectedFolders.length <= 2
      ? selectedFolders.map((folder) => folder.name).join(", ")
      : `Đã chọn ${selectedFolders.length} thư mục`;

  return (
    <section className="card-test-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">KHÔNG GIAN HỌC TẬP</div>
          <h1>Dịch câu Đức ↔ Việt</h1>
          <p>Nhập yêu cầu bài học, AI tạo câu theo đúng yêu cầu để bạn dịch và được chấm.</p>
        </div>
      </div>

      <div className="translation-layout">
        <div className="translation-panel">
          <div className="card-test-config-title">Thư mục từ vựng (chọn 1 hoặc nhiều)</div>
          {folders.length ? (
            <div className="translation-folder-select" ref={folderMenuRef}>
              <button
                type="button"
                className={`translation-folder-select-trigger ${folderMenuOpen ? "open" : ""}`}
                onClick={() => setFolderMenuOpen((open) => !open)}
                aria-haspopup="listbox"
                aria-expanded={folderMenuOpen}
              >
                <span className="translation-folder-select-value">{folderTriggerLabel}</span>
                <span className="translation-folder-select-caret" aria-hidden="true">▾</span>
              </button>
              {folderMenuOpen && (
                <div className="translation-folder-menu" role="listbox" aria-multiselectable="true">
                  {folders.map((folder) => {
                    const active = selectedFolderIds.includes(folder.id);
                    return (
                      <label key={folder.id} className={`translation-folder-option ${active ? "active" : ""}`}>
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => toggleFolder(folder.id)}
                        />
                        <span className="translation-folder-dot" style={{ background: folder.color || "#6f93f2" }} />
                        <span className="translation-folder-option-name">{folder.name}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <p className="muted" style={{ margin: 0 }}>Chưa có thư mục từ vựng. Bạn vẫn có thể nhập yêu cầu để AI tạo câu.</p>
          )}
          <p className="muted translation-hint" style={{ margin: 0 }}>
            {selectedFolders.length
              ? `${vocabulary.length} thẻ từ · AI sẽ chia ngẫu nhiên thành các câu, mỗi thẻ được kiểm tra đúng một lần. Không cần chọn số câu.`
              : "Chưa chọn thư mục nào; hãy chọn thư mục có thẻ từ để AI tạo câu."}
          </p>

          <div className="card-test-config-title">Chiều dịch</div>
          <div className="table-test-direction-grid">
            <button
              type="button"
              className={`card-test-difficulty ${direction === "vi-to-de" ? "active" : ""}`}
              onClick={() => setDirection("vi-to-de")}
            >
              <strong>Việt → Đức</strong>
              <small>AI cho câu tiếng Việt, bạn dịch sang tiếng Đức.</small>
            </button>
            <button
              type="button"
              className={`card-test-difficulty ${direction === "de-to-vi" ? "active" : ""}`}
              onClick={() => setDirection("de-to-vi")}
            >
              <strong>Đức → Việt</strong>
              <small>AI cho câu tiếng Đức, bạn dịch sang tiếng Việt.</small>
            </button>
          </div>

          <div className="card-test-config-title">Trình độ & độ khó</div>
          <div className="translation-config-row">
            <label className="translation-field">
              <span>Trình độ</span>
              <select className="table-test-select" value={level} onChange={(e) => setLevel(e.target.value)}>
                {AI_LEVELS.map((item) => (
                  <option key={item.id} value={item.id}>{item.id} – {item.label}</option>
                ))}
              </select>
            </label>
            <label className="translation-field">
              <span>Độ khó</span>
              <select className="table-test-select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                {EXAM_DIFFICULTIES.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="translation-field">
            <span>Chủ đề (tuỳ chọn)</span>
            <input
              className="table-test-select"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Ví dụ: đi chợ, xin nghỉ phép, hẹn lịch khám..."
            />
          </label>

          <label className="translation-field">
            <span>Yêu cầu bài học / form nhập cho AI</span>
            <textarea
              className="translation-textarea"
              rows={5}
              value={requirement}
              onChange={(e) => setRequirement(e.target.value)}
              placeholder={"Ví dụ: Tạo câu về thì Perfekt với haben/sein, có từ chỉ thời gian. Hoặc: câu giao tiếp ở bệnh viện, dùng modal verb können/müssen..."}
            />
          </label>

          <div className="card-test-setup-actions">
            <button type="button" className="btn-primary" onClick={generate} disabled={loading}>
              {loading ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
              {loading ? "AI đang tạo câu..." : "AI tạo câu để dịch"}
            </button>
          </div>
          {loading && (
            <p className="muted translation-hint" style={{ margin: 0 }}>
              Đang chờ AI... Nếu quá 1 phút, ứng dụng sẽ báo lỗi để bạn thử lại.
            </p>
          )}
          {error && !loading && (
            <div className="table-test-grade-error" role="alert">{error}</div>
          )}
        </div>

        <div className="translation-panel">
          <div className="translation-result-head">
            <div>
              <div className="card-test-config-title" style={{ marginTop: 0 }}>Bài dịch của bạn</div>
              {session ? (
                <p className="muted" style={{ margin: 0 }}>
                  {session.totalCards || vocabulary.length} thẻ → {session.items.length} câu ngẫu nhiên · {session.level} · {getExamDifficulty(session.difficulty).label} · {session.direction === "vi-to-de" ? "Việt → Đức" : "Đức → Việt"}
                  {session.folderNames?.length ? ` · ${session.folderNames.join(", ")}` : ""}
                  {session.fallback ? " · bài dự phòng" : ""}
                </p>
              ) : (
                <p className="muted" style={{ margin: 0 }}>Chưa có câu nào. Nhập yêu cầu rồi bấm “AI tạo câu để dịch”.</p>
              )}
            </div>
            {session?.items?.length ? (
              <div className="translation-result-actions">
                {session.fallback && (
                  <button type="button" className="btn-secondary" onClick={generate} disabled={loading}>
                    {loading ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
                    Thử lại với AI
                  </button>
                )}
                <button type="button" className="btn-primary" onClick={gradeAll} disabled={gradingAll}>
                  {gradingAll ? <Loader2 size={16} className="spin" /> : <CheckCircle2 size={16} />}
                  {gradingAll ? "AI đang chấm..." : "AI chấm tất cả"}
                </button>
              </div>
            ) : null}
          </div>

          {session?.items?.length ? (
            <div className="translation-list">
              {session.items.map((item, index) => {
                const grade = item.grade || {};
                return (
                  <div key={item.id} className="translation-item">
                    <div className="translation-item-head">
                      <span className="translation-index">{index + 1}</span>
                      <div className="translation-source">
                        <span className="vocab-language">{sourceLabel}</span>
                        <p>{item.source}</p>
                        {item.words?.length ? (
                          <div className="translation-word-chips">
                            {item.words.map((word) => <span key={word}>{word}</span>)}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <label className="translation-field">
                      <span>Bản dịch của bạn ({targetLabel})</span>
                      <textarea
                        className="translation-textarea"
                        rows={2}
                        value={item.answer}
                        onChange={(e) => setAnswer(item.id, e.target.value)}
                        placeholder={direction === "vi-to-de" ? "Nhập câu tiếng Đức..." : "Nhập câu tiếng Việt..."}
                        spellCheck={false}
                      />
                    </label>
                    <div className="table-test-sentence-actions">
                      <button
                        type="button"
                        className="btn-small btn-secondary"
                        onClick={() => gradeOne(item)}
                        disabled={grade.loading || !String(item.answer || "").trim()}
                      >
                        {grade.loading ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
                        {grade.loading ? "Đang chấm..." : "AI chấm câu"}
                      </button>
                      {grade.stale && !grade.loading && grade.correct !== undefined && (
                        <span className="muted table-test-stale">Đã sửa, bấm chấm lại.</span>
                      )}
                    </div>
                    {grade.error && <div className="table-test-grade-error">{grade.error}</div>}
                    {!grade.loading && grade.correct === true && (
                      <div className="table-test-grade ok">
                        <span className="table-test-ok"><CheckCircle2 size={15} /> Đúng</span>
                        {grade.explanation ? <p>{grade.explanation}</p> : null}
                        {grade.corrected && grade.corrected !== String(item.answer || "").trim() ? <p><strong>Gợi ý:</strong> {grade.corrected}</p> : null}
                      </div>
                    )}
                    {!grade.loading && grade.correct === false && (
                      <div className="table-test-grade bad">
                        <span className="table-test-bad-inline"><XCircle size={15} /> Chưa đúng</span>
                        {grade.explanation ? <p>{grade.explanation}</p> : null}
                        {grade.corrected ? <p><strong>Đáp án gợi ý:</strong> {grade.corrected}</p> : null}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-box">
              <Languages size={28} />
              <p>AI sẽ tạo câu theo yêu cầu bạn nhập.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
