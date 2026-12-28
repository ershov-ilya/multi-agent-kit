// Every piece of prose the engine writes into project files, by locale (ADR-0010, section 2.4).
// English is the default and the fallback for a missing key or an unknown locale. The table belongs to
// the engine: its own output must not depend on an optional locale package. Messages printed to the
// terminal are not here: they stay English in every locale.

const sections = (...headings) => headings.map((heading) => `## ${heading}\n\nTODO`).join("\n\n");

const en = {
  index: {
    always: "always",
    forFiles: (globs) => `for files \`${globs}\``,
    onlyIn: (scope) => `only in \`${scope}/\``,
    rulesHeading: "### Rules",
    rulesIntro: "Read the rules marked \"always\" before you start; read the others when the task or the file matches the description.",
    rolesHeading: "### Subagent roles",
    rolesIntro: (tools) => `${tools} has no file-based subagents. To hand a task to a role, read its file and pass the text to the subagent (Hermes: in \`context\` of the \`delegate_task\` call; OpenClaw: in the task of \`sessions_spawn\`).`,
    toolsJoin: " and ",
    blockHeading: "## Project rules and roles",
    blockIntro: "This section is for tools that do not read rule files on their own (Codex, Hermes, OpenCode, Kimi Code, OpenClaw): the texts are at the paths below, read them with your file tools.",
    skillsHint: "The project's skills are in `.agents/skills/<name>/SKILL.md`. If they are not in your list of skills, look at `description` at the top of each `SKILL.md` and read the file you need directly.",
    privateHint: "Personal rules and roles, if the file exists: `.agents/private-index.md`.",
    privateTitle: "# Personal rules and roles",
  },
  layers: {
    fallback: "<local layer>",
    local: (directory) => `in the local layer \`${directory}/\``,
    subprojects: (list) => `in the layer of the subproject they belong to: ${list}`,
    none: "in a pack of one of the sources (the project has no layer of its own: the `local` key of `multi-agent-kit.json` sets it)",
  },
  decisionsFallback: "<decisions directory>",
  workflowDescription: "Managing capabilities through one agent-kit.",
  decisions: {
    BRD: sections("Business goal and users", "Scenarios and business rules", "Scope", "Acceptance criteria"),
    TASK: sections("Expected result", "Scope of work", "Related documents", "Acceptance criteria and checks"),
    RFC: sections("Context", "Options and trade-offs", "Proposal", "Acceptance criteria"),
    ADR: sections("Context", "Decision", "Consequences and constraints"),
    OPS: sections("Context", "Experience and checks"),
    TESTS: `## Feature and related documents

Which behaviour is protected? Links to the requirements, the task or the bug report.

## Scenarios

| ID | Preconditions and data | Action | Expected result | Level | Automated test (file and name) | Status |
|----|------------------------|--------|-----------------|-------|--------------------------------|--------|
| 1 | TODO | TODO | TODO | TODO | — | planned |

For an obsolete scenario write deprecated, the reason and a link to the replacement, if there is one.
If the whole plan is obsolete, write deprecated in the status field at the top of the file.

## Regression when fixing a bug

- Scenario and how to reproduce it — TODO
- Before the fix — what failed and why
- After the fix — the result of the same check

## Automated run

- Command and environment — TODO
- Data preparation, isolation and cleanup — TODO
- Run in CI or in the regular test suite — TODO

## Gaps

What is left to check, why, and how to reproduce it by hand?`,
    FEEDBACK: `## Rounds

| Round | Date | Source of the feedback | Build or commit | Items |
|-------|------|------------------------|-----------------|-------|
| 1 | YYYY-MM-DD | manual check, tester agent, user or production | TODO | F-01 |

## F-01 [open] Short title of the observation

- Round — 1.
- Observed — steps, environment and data, what happened.
- Expected — what should have happened and where it is written (requirement, criterion, scenario).
- Severity — blocker, important, desirable or note.
- Decision — what is done about it and why. For rejected write the reason, for duplicate the item.
- Follow-up — the TASK or RFC that takes it, or a fix within the source request; then the check.

### History

- YYYY-MM-DD — recorded. Add decisions, links and re-checks with dates.`,
    "ASK-HUMAN": `## H-01 [open] What has to be decided or done

- Context and reason — what was found, why a person is needed, a link to the task or OPS.
- Question or manual step — the exact request from the chat, the options and a recommendation.
- Dependencies — what waits for the answer, whether it blocks the release, a deadline or a condition to return.
- Consequences for production — what happens without the action, where and by which symptoms to notice it.
- Check — how to confirm the cause, what counts as done and where to see the result.

### History

- YYYY-MM-DD — the question was asked or the action requested. Add answers, decisions and checks with dates.`,
  },
  active: {
    title: "# Decisions index",
    columns: ["ID", "Document", "Status", "Implementation"],
    open: "Open",
    journals: "Questions and actions for a person",
    feedback: "Feedback on the implementation",
    requirements: "Business requirements",
    coverage: "Test coverage",
    openTasks: "Open tasks",
    closedTasks: "Closed tasks",
    archivedCoverage: "Obsolete test plans",
  },
  pending: {
    review: "[review]",
    noHeadings: "No item headings",
    empty: "No open ASK-HUMAN or FEEDBACK items in the configured directory.",
  },
};

const ru = {
  index: {
    always: "всегда",
    forFiles: (globs) => `для файлов \`${globs}\``,
    onlyIn: (scope) => `только в \`${scope}/\``,
    rulesHeading: "### Правила",
    rulesIntro: "Правила с пометкой «всегда» прочитай до начала работы, остальные — когда задача или файл подходят под описание.",
    rolesHeading: "### Роли субагентов",
    rolesIntro: (tools) => `Файловых субагентов у ${tools} нет. Чтобы поручить задачу роли, прочитай её файл и передай текст субагенту (Hermes — в \`context\` вызова \`delegate_task\`, OpenClaw — в задании \`sessions_spawn\`).`,
    toolsJoin: " и ",
    blockHeading: "## Правила и роли проекта",
    blockIntro: "Этот раздел для инструментов, которые не читают файлы правил сами (Codex, Hermes, OpenCode, Kimi Code, OpenClaw): тексты лежат по путям ниже, читай их файловыми инструментами.",
    skillsHint: "Скиллы проекта лежат в `.agents/skills/<имя>/SKILL.md`. Если их нет в твоём списке скиллов, посмотри `description` в начале каждого `SKILL.md` и читай нужный файл напрямую.",
    privateHint: "Личные правила и роли, если файл есть: `.agents/private-index.md`.",
    privateTitle: "# Личные правила и роли",
  },
  layers: {
    fallback: "<локальный слой>",
    local: (directory) => `в локальном слое \`${directory}/\``,
    subprojects: (list) => `в слое подпроекта, которому они принадлежат: ${list}`,
    none: "в паке одного из источников (своего слоя у проекта нет: его задаёт ключ `local` в `multi-agent-kit.json`)",
  },
  decisionsFallback: "<каталог decisions>",
  workflowDescription: "Управление capabilities через единый agent-kit.",
  decisions: {
    BRD: sections("Бизнес-цель и пользователи", "Сценарии и бизнес-правила", "Границы", "Критерии приёмки"),
    TASK: sections("Ожидаемый результат", "Границы работы", "Связанные документы", "Критерии приёмки и проверки"),
    RFC: sections("Контекст", "Варианты и компромиссы", "Предложение", "Критерии приёмки"),
    ADR: sections("Контекст", "Решение", "Последствия и ограничения"),
    OPS: sections("Контекст", "Опыт и проверки"),
    TESTS: `## Фича и связанные документы

Какое поведение защищаем? Ссылки на требования, задачу или описание бага.

## Сценарии

| ID | Предусловия и данные | Действие | Ожидаемый результат | Уровень | Автотест (файл и имя) | Статус |
|----|----------------------|----------|---------------------|---------|-----------------------|--------|
| 1 | TODO | TODO | TODO | TODO | — | planned |

Для устаревшего сценария укажи deprecated, причину и ссылку на замену, если она есть.
Если устарел весь план, укажи deprecated в поле status в начале файла.

## Регрессия при исправлении бага

- Сценарий и способ воспроизведения — TODO
- До исправления — что упало и почему
- После исправления — результат той же проверки

## Автоматический запуск

- Команда запуска и окружение — TODO
- Подготовка данных, изоляция и очистка — TODO
- Запуск в CI или в штатном наборе тестов — TODO

## Пробелы

Что осталось проверить, почему и как воспроизвести вручную?`,
    FEEDBACK: `## Раунды

| Раунд | Дата | Источник обратной связи | Сборка или коммит | Пункты |
|-------|------|-------------------------|-------------------|--------|
| 1 | ГГГГ-ММ-ДД | ручная проверка, агент-тестировщик, пользователь или продакшен | TODO | F-01 |

## F-01 [open] Короткий заголовок наблюдения

- Раунд — 1.
- Наблюдалось — шаги, окружение и данные, что произошло.
- Ожидалось — что должно было произойти и где это записано (требование, критерий, сценарий).
- Важность — блокер, важно, желательно или заметка.
- Решение — что с этим делаем и почему. Для rejected укажи причину, для duplicate — пункт.
- Следствие — TASK или RFC, куда пункт взят, либо правка в рамках исходной постановки; затем проверка.

### История

- ГГГГ-ММ-ДД — записано. Добавляй решения, ссылки и повторные проверки с датами.`,
    "ASK-HUMAN": `## H-01 [open] Что нужно решить или сделать

- Контекст и причина — что обнаружено, почему нужен человек, ссылка на постановку или OPS.
- Вопрос или ручной шаг — точная просьба из чата, варианты и рекомендация.
- Зависимости — что ждёт ответа, блокирует ли выпуск, срок или условие возврата.
- Последствия для продакшена — что произойдёт без действия, где и по каким симптомам это заметить.
- Проверка — как подтвердить причину, что считать выполнением и где увидеть результат.

### История

- ГГГГ-ММ-ДД — задан вопрос или запрошено действие. Добавляй ответы, решения и проверки с датами.`,
  },
  active: {
    title: "# Индекс решений",
    columns: ["ID", "Документ", "Статус", "Внедрение"],
    open: "Открыто",
    journals: "Вопросы и действия человека",
    feedback: "Обратная связь по реализации",
    requirements: "Бизнес-требования",
    coverage: "Покрытие тестами",
    openTasks: "Открытые задачи",
    closedTasks: "Закрытые задачи",
    archivedCoverage: "Устаревшие планы тестирования",
  },
  pending: {
    review: "[проверить]",
    noHeadings: "Нет заголовков пунктов",
    empty: "Нет открытых пунктов ASK-HUMAN и FEEDBACK в настроенном каталоге.",
  },
};

const TABLES = { en, ru };

// A group or a value missing in a locale falls back to English, key by key.
const withFallback = (table, fallback) => new Proxy(table, {
  get(target, key) {
    const value = target[key] ?? fallback[key];
    const base = fallback[key];
    return value && typeof value === "object" && !Array.isArray(value) && base && value !== base ? withFallback(value, base) : value;
  },
});

export const LOCALES = Object.keys(TABLES);

export function messages(locale) {
  const table = TABLES[String(locale || "en").split("-")[0]];
  return table && table !== en ? withFallback(table, en) : en;
}
