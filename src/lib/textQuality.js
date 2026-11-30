// Chặn các chuỗi rõ ràng là vô nghĩa trước khi gửi cho AI chấm.
// Chỉ xét các dạng dễ nhận biết (toàn dấu câu, lặp một ký tự, không có nguyên âm)
// để không chấm sai những câu tiếng Đức ngắn nhưng hợp lệ như "Ja", "Nein", "Ich".
export const MEANINGLESS_FEEDBACK =
  "Câu bạn nhập không có nghĩa gì cả. Hãy viết câu tiếng Đức có nội dung rõ ràng để AI chấm điểm.";

export function isMeaninglessInput(value) {
  const raw = String(value || "").trim();
  if (!raw) return true;
  const letters = raw.replace(/[\p{P}\p{S}\p{N}\s]/gu, "");
  if (!letters) return true;
  const lower = letters.toLocaleLowerCase("de");
  if (/^(.)\1{2,}$/u.test(lower)) return true;
  if (new Set(lower).size === 1 && letters.length >= 3) return true;
  if (letters.length >= 3 && !/[aeiouyäöüáéíóúàèìòùâêôûãõ]/iu.test(lower)) return true;
  return false;
}
