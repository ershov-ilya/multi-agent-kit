import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

export const askHumanBody = `## H-01 [open] Что нужно решить или сделать

- Контекст и причина — что обнаружено, почему нужен человек, ссылка на постановку или OPS.
- Вопрос или ручной шаг — точная просьба из чата, варианты и рекомендация.
- Зависимости — что ждёт ответа, блокирует ли выпуск, срок или условие возврата.
- Последствия для продакшена — что произойдёт без действия, где и по каким симптомам это заметить.
- Проверка — как подтвердить причину, что считать выполнением и где увидеть результат.

### История

- ГГГГ-ММ-ДД — задан вопрос или запрошено действие. Добавляй ответы, решения и проверки с датами.`;

const closed = new Set(["answered", "done", "declined", "cancelled"]);

// The item heading is the only source of status. Ambiguous entries stay visible for review.
export function pendingItems(content) {
  const items = [];
  let fence;
  let found = false;
  for (const [index, line] of content.split(/\r?\n/).entries()) {
    if (fence) {
      if (fence.test(line)) fence = undefined;
      continue;
    }
    const start = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (start) {
      fence = new RegExp(`^ {0,3}${start[1][0]}{${start[1].length},}\\s*$`);
      continue;
    }
    if (!/^ {0,3}##\s+/.test(line)) continue;
    found = true;
    const title = line.trimStart().slice(2).trim();
    const status = title.match(/^H-\d+ \[([a-z]+)\] \S/)?.[1];
    if (!closed.has(status)) {
      const review = status !== "open" && status !== "deferred";
      items.push({ line: index + 1, title: review ? `[проверить] ${title}` : title });
    }
  }
  if (!found) items.push({ line: 1, title: "[проверить] Нет заголовков пунктов" });
  return items;
}

// Read files directly, including nested phases. Never refresh an index during an audit.
export async function pendingReport(root, directory) {
  const rows = [];
  async function visit(folder) {
    const entries = await readdir(folder, { withFileTypes: true });
    for (const entry of entries) {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== ".git" && entry.name !== "node_modules") await visit(file);
      } else if (entry.isFile() && /^(?:\d{4}-)?ASK-HUMAN(?:-.*)?\.md$/i.test(entry.name)) {
        const name = path.relative(root, file);
        for (const item of pendingItems(await readFile(file, "utf8"))) {
          rows.push(`${name}:${item.line} ${item.title}`);
        }
      }
    }
  }
  try {
    await visit(directory);
  } catch (error) {
    if (error.code !== "ENOENT" || error.path !== directory) throw error;
  }
  return rows.sort().join("\n") || "Нет открытых пунктов ASK-HUMAN в настроенном каталоге.";
}
