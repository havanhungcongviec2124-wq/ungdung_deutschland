import { ArrowLeft, Play, Table2 } from "lucide-react";
import Modal from "../Modal";

export default function TableTestSetupModal({ flow, onBack, onClose }) {
  const count = flow.sourceCards.length;
  const canStart = count > 0;

  return (
    <Modal title="Kiểm tra theo dạng bảng" onClose={onClose}>
      <div className="table-test-setup">
        <p className="muted">
          Chọn thư mục và chiều kiểm tra. Sau đó bạn sẽ điền đáp án vào bảng (không phân biệt hoa thường).
        </p>

        <div className="study-limit-field">
          <div className="study-limit-heading">
            <label htmlFor="table-test-folder">Chọn thư mục</label>
          </div>
          <select
            id="table-test-folder"
            className="table-test-select"
            value={flow.folderId}
            onChange={(event) => flow.setFolderId(event.target.value)}
          >
            {flow.folders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
          <small>{count} thẻ sẽ được đưa vào bảng kiểm tra.</small>
        </div>

        <div className="card-test-config-title">Chọn chiều kiểm tra</div>
        <div className="table-test-direction-grid">
          <button
            type="button"
            className={`card-test-difficulty ${flow.direction === "de-to-vi" ? "active" : ""}`}
            onClick={() => flow.setDirection("de-to-vi")}
          >
            <strong>Đức → Việt</strong>
            <small>Cột trái là tiếng Đức, bạn nhập nghĩa tiếng Việt.</small>
          </button>
          <button
            type="button"
            className={`card-test-difficulty ${flow.direction === "vi-to-de" ? "active" : ""}`}
            onClick={() => flow.setDirection("vi-to-de")}
          >
            <strong>Việt → Đức</strong>
            <small>Cột trái là tiếng Việt, bạn nhập từ tiếng Đức.</small>
          </button>
        </div>

        <div className="card-test-setup-actions">
          <button type="button" className="btn-secondary" onClick={onBack}>
            <ArrowLeft size={16} /> Quay lại
          </button>
          <button type="button" className="btn-primary" disabled={!canStart} onClick={flow.start}>
            <Play size={16} /> Bắt đầu
          </button>
        </div>
        {!canStart && <p className="study-limit-error">Thư mục này chưa có thẻ để kiểm tra.</p>}
      </div>
    </Modal>
  );
}
JS
