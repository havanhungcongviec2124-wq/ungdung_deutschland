import { getApiOrigin } from "./folderSharing";
import { DEFAULT_EXAM_DIFFICULTY } from "./examLevels";
import { isMeaninglessInput, MEANINGLESS_FEEDBACK } from "./textQuality";

const TRANSLATION_TIMEOUT_MS = 30000;

async function post(path, payload, timeoutMs = TRANSLATION_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = timeoutMs > 0 ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
  let response;
  try {
    response = await fetch(`${getApiOrigin()}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw new Error("AI phản hồi quá lâu. Hãy thử lại.");
    throw new Error("Không kết nối được dịch vụ AI. Hãy kiểm tra kết nối Internet.");
  } finally {
    if (timer) window.clearTimeout(timer);
  }
  const raw = await response.text();
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new Error(`Dịch vụ AI trả về dữ liệu không hợp lệ (HTTP ${response.status}).`);
  }
  if (!response.ok) throw new Error(body?.error || `Dịch vụ AI lỗi (${response.status}).`);
  return body;
}

export function generateTranslationExercises({
  level,
  difficulty = DEFAULT_EXAM_DIFFICULTY,
  direction = "vi-to-de",
  topic = "",
  requirement = "",
  vocabulary = [],
}) {
  // Tạo câu có thể mất vài phút: không đặt giới hạn thời gian ở client.
  return post("/api/translation/generate", {
    level,
    difficulty,
    direction,
    topic,
    requirement,
    vocabulary,
    seed: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  }, 0);
}

export function checkTranslation({ level, difficulty, direction, source, answer, reference }) {
  const value = String(answer || "").trim();
  if (!value) throw new Error("Hãy nhập bản dịch.");
  if (isMeaninglessInput(value)) {
    return Promise.resolve({ correct: false, corrected: "", explanation: MEANINGLESS_FEEDBACK });
  }
  return post("/api/translation/check", {
    level,
    difficulty,
    direction,
    source,
    answer: value,
    reference,
  });
}
