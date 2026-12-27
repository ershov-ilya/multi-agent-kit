# multi-agent-kit

Один источник скиллов, агентов, правил, команд и MCP-серверов для **Claude Code**, **Cursor** и **Codex**, а по запросу — для **GitHub Copilot**, **OpenCode**, **Kimi Code**, **Hermes** и **OpenClaw**. Скилл пишется один раз, проект подключает нужные паки — и каждый проект получает одни и те же актуальные файлы для каждого инструмента. Публичные паки живут здесь; приватные и проектные слои остаются в ваших собственных репозиториях.

> Скиллы в комплекте написаны на русском. Движок и формат паков не зависят от языка.

## Зачем

Если вы работаете с ИИ-агентами для кода в нескольких проектах, эти проблемы вам знакомы:

- **Копии расходятся.** Хороший скилл копируют из проекта в проект; вы улучшаете его в одном месте,
  а остальные копии остаются старыми.
- **Три инструмента — три формата.** Claude Code ждёт `.claude/skills/`, Cursor — `.cursor/rules/*.mdc`,
  Codex — `.agents/skills/` и агентов в TOML. Держать их в синхроне вручную — пустая работа.
- **Личное и публичное перемешиваются.** Одни скиллы можно отдавать наружу, в других — клиенты, хосты
  или заметки. Копирование не различает одно и другое.
- **Новый ноутбук или новый коллега начинают с нуля.** Скиллы живут только в тех проектах, куда их
  когда-то скопировали.
- **Каждый новый проект собирается заново.** Оркестратор, агенты QA и devops, записи решений —
  настраиваются каждый раз с начала.

## Что вы получаете

- **Один источник, много проектов.** Скиллы живут в паках (этот npm-пакет, командный kit, личный kit).
  Проекты указывают, какие паки им нужны; `sync` генерирует файлы. Улучшили скилл один раз — каждый
  проект подхватит его при следующем `sync`.
- **Все инструменты сразу.** Один скилл или агент автоматически становится файлами в `.claude/`,
  `.cursor/` и `.codex/` / `.agents/`, а для подключённых инструментов — в `.github/`, `.opencode/`, `.kimi-code/`.
- **Перегенерация без напоминаний.** Хуки сессий, git-хуки и наблюдатель по желанию сами запускают `sync`,
  когда меняется скилл.
- **Публичные и приватные слои.** Приватные kit-ы не попадают в git ни в одном проекте, который их
  использует; публичные можно отдавать и улучшать всем вместе.
- **Каждому проекту — своё.** `list` показывает всё доступное; `enable` / `disable` включают и
  выключают паки или отдельные скиллы.
- **Правки откуда угодно.** Поправили скилл внутри проекта или агент создал новый в `.claude/skills/`?
  `adopt` возвращает его в источник, а оттуда — во все инструменты и проекты.
- **Безопасно по устройству.** Движок трогает только файлы, которые сам создал (у них есть маркер),
  и отказывается перезаписывать всё остальное. `check` в CI ловит устаревшие файлы и приватные файлы,
  которые просочились в git.
- **Готовый шаблон проекта.** `create-multi-agent-project` поднимает монорепозиторий с оркестратором,
  зональными субагентами, QA, devops и процессом ADR / RFC.

## Две команды, две задачи

Этот репозиторий публикует **два npm-пакета**. Их легко перепутать:

| | `npx create-multi-agent-project my-app` | `npx multi-agent-kit <command>` |
|---|---|---|
| Что это | одноразовый генератор проекта (как `create-react-app`) | сам инструмент |
| Когда | один раз, когда проект рождается | каждый день, внутри уже существующего проекта |
| Что делает | создаёт папку `my-app` из шаблона, добавляет `multi-agent-kit` в `devDependencies`, устанавливает его, генерирует файлы агентов | `sync`, `check`, `list`, `enable`, `adopt`, `delete`, … |
| Дальше | больше не нужен | остаётся в проекте как dev-зависимость |

Генератор — тонкая обёртка: `npx create-multi-agent-project my-app` делает то же самое, что
`npx -y multi-agent-kit create my-app --install`. `npm create multi-agent-project my-app` — другое
написание того же самого.

### Откуда npx берёт код и какую версию

`npx <package>` ищет пакет в таком порядке и запускает первое совпадение:

1. `node_modules` текущего проекта (dev-зависимость);
2. глобальная установка (`npm i -g`);
3. собственный кэш npx (`~/.npm/_npx/`) от прошлых запусков;
4. реестр npm: пакет скачивается в кэш, перед этим спрашивается «Ok to proceed?».

Что это значит на практике:

| Вы пишете | Вы получаете |
|-----------|--------------|
| `npx multi-agent-kit sync` в проекте с dev-зависимостью | версию, зафиксированную в `package.json` этого проекта — одну и ту же для всей команды |
| `npx -y multi-agent-kit sync` в папке без `package.json` | то, что npx найдёт в кэше, или последнюю версию с npm; `-y` пропускает вопрос |
| `npx -y multi-agent-kit@latest sync` | всегда самый свежий релиз |
| `npx -y multi-agent-kit@1 sync` | самую новую 1.x: свежие исправления, без внезапного мажорного обновления |
| `npx -y github:ershov-ilya/multi-agent-kit#v1.0.0 sync` | прямо с GitHub по тегу, npm не участвует |

Локальный клон этого репозитория npx **сам по себе никогда** не использует. Чтобы работать над самим
kit-ом, либо запускайте `node ~/code/multi-agent-kit/bin/multi-agent-kit.mjs <command>`, либо один раз
сделайте `npm link` в клоне, либо укажите источник в `multi-agent-kit.json`:
`{ "package": "multi-agent-kit", "path": "~/code/multi-agent-kit" }`.

## С чего начать

**Новый проект** — монорепозиторий с `workspace/`, `web/`, `engine/`, оркестратором и записями решений:

```bash
npx create-multi-agent-project@latest my-app
```

Затем заполните `workspace/agent-kit/context/project.md` и `vars` в `multi-agent-kit.json`.

**Уже существующий проект на Node.js:**

```bash
npm i -D multi-agent-kit
npx multi-agent-kit init      # пишет multi-agent-kit.json (переиспользует старую папку agent-kit/, если она есть)
npx multi-agent-kit sync      # генерирует .claude/ .cursor/ .codex/ .agents/
```

**Папка без `package.json`** (заметки, хранилище Obsidian, не-JS проект) — напишите
`multi-agent-kit.json` (или запустите `npx -y multi-agent-kit init`) и используйте `npx -y multi-agent-kit@1 sync`.
Пропишите в конфиге `"cli": "npx -y multi-agent-kit@1"`, чтобы агенты в этом проекте вызывали ту же команду.

**Проект, в котором скиллы уже скопированы вручную:** напишите конфиг, затем

```bash
npx multi-agent-kit sync --take-over
```

Копии, совпадающие с источником, становятся управляемыми; остальные выводятся списком, чтобы вы решили по каждой.

**Коллега клонирует проект, или у вас новый ноутбук:**

```bash
npm install
npx multi-agent-kit sync --update   # заодно подтягивает командные и приватные kit-ы из git
```

У проектов из шаблона для этого есть npm-скрипты: `npm run agents:sync`,
`agents:update`, `agents:check`.

## Поставить один скилл

Чтобы попробовать один скилл, весь kit не нужен. Достаточно одной из двух команд в любой папке,
в том числе без `package.json`:

```bash
npx -y multi-agent-kit@1 add seogeo                              # свой установщик kit
npx skills add ershov-ilya/multi-agent-kit --skill seogeo        # сторонний CLI skills (skills.sh)
```

| | `multi-agent-kit add` | `npx skills add` |
|---|---|---|
| Что привозит | скиллы, а также агентов, правила, команды, MCP-серверы и паки целиком | только скиллы |
| Что остаётся в проекте | `multi-agent-kit.json` с `"packs": []` и тем, что вы запросили: проект становится проектом kit, дальше работают `add`, `list` и `sync --update` | файлы скилла и `skills-lock.json` этого CLI |
| Инструменты | найденные в проекте (`.claude/`, `.cursor/`, `.codex/`, `AGENTS.md`, …), иначе Cursor, Claude Code и Codex; выбрать явно: `--targets claude,cursor` | те, что определит этот CLI или вы передадите через `-a` |
| Обновление | `sync` после обновления пакета, `sync --update` для git-китов | `npx skills update` |

Без конфига `add` пишет только конфиг, скилл для выбранных инструментов и манифесты kit: без
оркестратора, правил и блоков в `AGENTS.md`. С конфигом `add` равна `enable`, а `remove` равна
`disable`. Обе принимают несколько имён и выполняют один `sync`.

Публичные скиллы (тексты в основном на русском; агент отвечает на языке пользователя):

| Пак | Скилл | Для чего |
|-----|-------|----------|
| `core` | `design-agent-pack` | проектирование, сборка и ревью паков на базе Agent Skills и MCP |
| `design` | `design` | какой дизайн-скилл применять и в каком порядке: направление и вкус, реализация, анимации, критика |
| `development` | `threat-review` | проход по RFC, ADR, TASK или BRD глазами атакующего до разработки |
| `growth` | `seogeo` | SEO и GEO: Google, Яндекс, Bing и видимость в AI-поиске |
| `growth` | `internet-marketing` | интернет-маркетинг для цифровых продуктов, сайтов и лендингов |
| `growth` | `micro-markup` | Open Graph, Twitter Cards и Schema.org JSON-LD: аудит и разметка |
| `growth` | `social-media-and-personal-brand` | соцсети и личный бренд для основателя, эксперта, стартапа и SaaS |
| `product` | `jobs-to-be-done` | Jobs To Be Done для цифровых продуктов, сайтов и лендингов |
| `product` | `nudge` | поведенческая экономика, когнитивные искажения и подталкивание в интерфейсах |
| `product` | `octalysis` | фреймворк геймификации Octalysis: 8 Core Drives и игровые техники |
| `product` | `presentation` | подготовка презентаций и выступлений уровня TED |
| `product` | `state-transitions` | что видит человек между нажатием и результатом |
| `product` | `user-best-practices-and-habits` | как люди на самом деле пользуются цифровыми сервисами в 2025–2026 годах |
| `safety` | `legal` | правовые требования к цифровым сервисам |
| `safety` | `secure-by-design` | безопасность при проектировании и разработке цифровых сервисов |
| `thinking` | `exothinking` | партнёр по мышлению для открытых, стратегических и творческих вопросов |

Большинство скиллов самодостаточны. Два ссылаются на соседей (`../legal/SKILL.md`); ссылка работает,
когда сосед тоже установлен, поэтому ставьте их набором:

```bash
# запуск сайта: поиск, превью ссылок, юридические страницы
npx -y multi-agent-kit@1 add seogeo micro-markup legal
npx skills add ershov-ilya/multi-agent-kit --skill seogeo micro-markup legal

# internet-marketing со всем, на что он ссылается
npx -y multi-agent-kit@1 add internet-marketing seogeo micro-markup social-media-and-personal-brand \
  jobs-to-be-done nudge octalysis user-best-practices-and-habits legal secure-by-design

# social-media-and-personal-brand со всем, на что он ссылается
npx -y multi-agent-kit@1 add social-media-and-personal-brand internet-marketing seogeo micro-markup \
  jobs-to-be-done nudge presentation legal
```

**От пробы к kit.** После `add` в проекте уже есть `multi-agent-kit.json`:

```bash
npx -y multi-agent-kit@1 list --long      # что ещё доступно
npx -y multi-agent-kit@1 add growth       # пак целиком
npx -y multi-agent-kit@1 add core         # процесс kit: /do, /summary, агент search
```

**Скилл уже установлен через `npx skills`.** Этот CLI хранит свою копию в `.agents/skills/<имя>/` и
делает ссылку `.claude/skills/<имя>` на неё либо копирует скилл прямо в папку одного инструмента. Kit не меняет файлы, которые создал не он, и не пишет
сквозь ссылку:

- скилл, которым kit не управляет, остаётся как есть; `list` показывает его как добавленный вручную,
  а `check --strict` падает, пока вы не заберёте его в слой командой `npx multi-agent-kit adopt --new`
  (файлы копируются, ссылка и копия стороннего CLI удаляются, скилл получают все инструменты);
- скилл с тем же именем, что kit должен сгенерировать, останавливает `sync` с указанием мешающего
  пути. Удалите чужую копию (`npx skills remove <имя>`), чтобы взять версию kit, или оставьте её:
  `npx multi-agent-kit disable <имя>`, затем `adopt --new <имя>`.

## Повседневные примеры

```bash
npx multi-agent-kit sync               # перегенерировать файлы из источников, которые уже есть
npx multi-agent-kit sync --update      # сначала подтянуть свежие версии git-kit-ов (команда, личное), затем перегенерировать
npx multi-agent-kit check              # ничего не менять, упасть, если файлы устарели — для CI и pre-commit
npx multi-agent-kit check --strict     # … и упасть, если в папках инструментов есть скиллы или агенты, добавленные вручную
npx multi-agent-kit watch              # перегенерировать при каждом изменении конфига, локального слоя или источника по path
```

`sync` берёт то, что лежит на диске и в git-кэше; `sync --update` сначала забирает git-источники. `check`
ничего не записывает.

```bash
npx multi-agent-kit list --long        # всё доступное: [x] включённые паки, on / ex / ovr по каждому элементу
npx multi-agent-kit enable growth      # включить целый пак
npx multi-agent-kit enable seogeo      # включить один скилл, остальной пак остаётся выключенным
npx multi-agent-kit disable octalysis  # выключить один скилл
```

`enable` / `disable` правят `packs`, `include` и `exclude` в `multi-agent-kit.json` и запускают `sync`.

```bash
npx multi-agent-kit adopt .claude/skills/nudge/SKILL.md    # вы правили сгенерированный файл: перенести правку в его источник
npx multi-agent-kit adopt --new                            # скилл создан вручную в .claude/skills/: перенести его в локальный слой
npx multi-agent-kit adopt --new --to acme-kit:team         # … или в командный kit, чтобы его получили и другие проекты
```

`adopt <file>` — для **изменений** существующих элементов; `adopt --new` — для **новых** элементов, которых
ещё нет ни в одном источнике. Поставьте в конфиге `"autoAdopt": "local"`, чтобы новые элементы подхватывались при каждом `sync`.

```bash
npx multi-agent-kit delete old-skill        # предпросмотр: что и откуда будет удалено
npx multi-agent-kit delete old-skill --yes  # удалить из записываемых источников, сгенерированных файлов и ручных копий
```

Удаление из общего kit-а затрагивает каждый проект, который его использует; для источников только для чтения
(npm-пакет, git-кэши) в этом проекте вместо удаления ставится `exclude`.

## Шпаргалка

| Я хочу… | Запустить |
|---------|-----------|
| начать новый проект | `npx create-multi-agent-project@latest my-app` |
| добавить kit в существующий проект | `npm i -D multi-agent-kit && npx multi-agent-kit init` |
| перегенерировать файлы агентов | `npx multi-agent-kit sync` (`npm run agents:sync`) |
| получить свежие командные / приватные kit-ы | `npx multi-agent-kit sync --update` (`npm run agents:update`) |
| проверить в CI | `npx multi-agent-kit check --strict` (`npm run agents:check`) |
| перегенерировать автоматически | `"autoSync": ["session", "commit"]` в конфиге или `npx multi-agent-kit watch` |
| забрать скиллы, скопированные вручную | `npx multi-agent-kit sync --take-over` |
| увидеть, что доступно | `npx multi-agent-kit list --long` |
| поставить скилл или пак одной командой | `npx -y multi-agent-kit@1 add <name>…` (создаёт минимальный конфиг, если его нет) |
| включить или выключить пак или скилл | `npx multi-agent-kit enable <name>` / `disable <name>` |
| сохранить правку сгенерированного файла | `npx multi-agent-kit adopt <file>` |
| опубликовать скилл, созданный вручную | `npx multi-agent-kit adopt --new [--to source:pack]` |
| удалить скилл везде | `npx multi-agent-kit delete <name>` → `--yes` |
| начать командный или приватный kit | `npx multi-agent-kit new-kit acme-team-kit` |
| проверить паки перед публикацией | `npx multi-agent-kit lint packs --deny lint-deny.txt` |
| записать принятое решение | `npx multi-agent-kit decisions create ADR platform topic --status accepted` |
| один раз взять самый новый kit | `npx -y multi-agent-kit@latest <command>` |

## Как это устроено

```
multi-agent-kit.json ──► sources ──► packs ──► local layer ──► .claude/ .cursor/ .codex/ .agents/ .mcp.json AGENTS.md
                         (package,    (core,    (ваши собственные
                          git, path)   product…) агенты, правила)
```

- **Источники** — места с `packs/`: этот npm-пакет, git-репозиторий или локальная папка.
- **Паки** — папки со `skills/`, `agents/`, `commands/`, `rules/`, `context/`, `mcp/`.
- **Локальный слой** — собственная папка проекта в том же формате. Она перекрывает паки.
- Более поздние слои перекрывают более ранние по имени элемента (`skills/nudge`, `agents/qa`, …).
- У сгенерированных файлов есть маркер `Generated by multi-agent-kit. Source: …`. Движок трогает
  только файлы с этим маркером и отказывается перезаписывать всё остальное.
- По умолчанию ничего не включено, кроме пака `core`: проект получает ровно те паки, которые перечислил.

### Конфиг

```json
{
  "name": "my-app",
  "targets": ["claude", "cursor", "codex"],
  "sources": [
    "multi-agent-kit",
    { "git": "git@github.com:me/my-private-kit.git", "ref": "main", "path": "~/code/my-private-kit", "private": true, "optional": true }
  ],
  "packs": ["core", "development", "product", "safety", "personal"],
  "include": ["growth/skills/seogeo"],
  "exclude": ["octalysis"],
  "local": "workspace/agent-kit",
  "vars": { "prod_host": "app-1", "domain": "example.com" },
  "decisions": { "directory": "workspace/docs/decisions", "scopes": ["platform", "web", "engine"] }
}
```

| Ключ | Значение |
|------|----------|
| `targets` | для каких инструментов генерировать: `claude`, `cursor`, `codex`, `copilot`, `opencode`, `kimi`, `hermes`, `openclaw` (по умолчанию первые три) |
| `sources` | `"package-name"`, `{ "package" }`, `{ "git", "ref" }` или `{ "path" }`; `path` побеждает, если путь существует |
| `packs` | какие паки включить; пишите `source-id:pack`, когда у двух источников одинаковое имя пака |
| `include` / `exclude` | отдельные элементы из других паков / элементы, которые нужно отбросить |
| `local` | собственный слой проекта |
| `vars` | значения для `{{vars.name}}` в файлах паков (значения по умолчанию берутся из `pack.json`) |
| `decisions` | включает процесс BRD / TASK / ASK-HUMAN / TESTS / RFC / ADR / OPS и команду `multi-agent-kit decisions` |
| `cli` | как агенты в этом проекте должны вызывать инструмент (по умолчанию `npx multi-agent-kit`) |
| `commitPrivate` | коммитить и файлы из приватных источников (по умолчанию они остаются вне git) |
| `autoAdopt` | `"local"` или `"source:pack"`: при каждом `sync` переносить элементы, добавленные вручную, в этот слой |
| `autoSync` | любые из `"session"`, `"commit"`, `"watch"`: перегенерация без ручного `sync` (см. ниже) |

### Публичные и приватные слои

Пометьте источник `"private": true` (или положите `"private": true` в его `multi-agent-kit.source.json`).
Файлы, сгенерированные из него, попадают в `.git/info/exclude`, никогда — в закоммиченные манифесты, а
`multi-agent-kit check` падает, если такой файл отслеживается git. Приватный элемент не может делить имя
с публичным, поэтому один и тот же путь не бывает публичным в одном чекауте и приватным в другом. У коллег
без доступа к источнику с `"optional": true` будет предупреждение, а не ошибка.

### Внешние скиллы

Пак может перечислить отдельные скиллы, которые лежат в чужом git-репозитории. В kit-е хранится только
ссылка; `sync` скачивает файлы и ставит их рядом со своими скиллами пака:

```json
{
  "description": "…",
  "external": [
    { "git": "https://github.com/emilkowalski/skills", "skill": "skills/emil-design-eng", "as": "emil-design-eng" },
    { "git": "https://github.com/Leonxlnx/taste-skill", "skill": "skills/taste-skill", "as": "design-taste-frontend", "commit": false }
  ]
}
```

- Коммит каждого скилла закреплён в `multi-agent-kit.lock.json` (коммитьте его). `sync` его не двигает;
  `sync --update` берёт голову ветки и печатает `имя: старый → новый, files changed: N`.
- Сторонний текст копируется как есть (без переменных и без переписывания ссылок), с обычным маркером
  владения. Блок `hooks:` из frontmatter вырезается, если в записи нет `"hooks": true`.
- При установке и при каждом обновлении `sync` перечисляет исполняемые файлы и скрипты скилла и
  предупреждает, если он больше 5 МБ или 500 файлов. `"exclude": ["assets/photos/**"]` отбрасывает файлы;
  `"commit": false` держит скилл вне git (как приватные файлы: `sync` восстанавливает их на каждой машине).
- `enable`, `disable`, `exclude`, `include` и `list` работают с внешним скиллом как с любым другим;
  `adopt` править его отказывается: перекройте его своим скиллом с тем же именем в локальном слое.

Так устроен встроенный пак `design`: `npx multi-agent-kit add design`. Подробности:
[docs/pack-format.md](docs/pack-format.md#external-skills).

### Свои kit-ы

Командные процессы, внутренние сервисы и личные заметки живут в kit-ах: отдельных (обычно приватных)
репозиториях того же формата. Начните с `npx multi-agent-kit new-kit acme-team-kit` и следуйте
[docs/private-and-team-kits.md](docs/private-and-team-kits.md).

### Что получает каждый инструмент

`cursor`, `claude` и `codex` включены по умолчанию, остальные подключаются явно. Скиллы и команды всех
инструментов, кроме Cursor и Claude Code, пишутся в одну общую папку `.agents/skills/`.

| | Правила | Субагенты | Команды | MCP-серверы |
|---|---|---|---|---|
| `claude` | `.claude/rules/` (`paths:` для подпроектов) | `.claude/agents/` | скиллы | `.mcp.json` |
| `cursor` | `.cursor/rules/*.mdc` | `.cursor/agents/` | `.cursor/commands/` | `.cursor/mcp.json` |
| `codex` | индекс в `AGENTS.md` | `.codex/agents/*.toml` | скиллы | `.codex/config.toml` |
| `copilot` | `.github/instructions/*.instructions.md` (`applyTo` из `globs`, `alwaysApply`, подпроекта) | `.github/agents/*.agent.md` | скиллы | `.github/mcp.json` |
| `opencode` | индекс в `AGENTS.md`; правила «всегда» ещё и в `instructions` файла `.opencode/opencode.json` | `.opencode/agents/` (`mode: subagent`) | `.opencode/commands/` | `.opencode/opencode.json` |
| `kimi` | индекс в `AGENTS.md` | `.kimi-code/agents/` | скиллы | `.kimi-code/mcp.json` |
| `hermes` | индекс в `AGENTS.md` | роли в индексе; текст передаётся в `delegate_task` | скиллы | `.hermes/mcp-servers.yaml`, перенести в `~/.hermes/config.yaml` вручную |
| `openclaw` | индекс в `AGENTS.md` | роли в индексе; текст передаётся в `sessions_spawn` | скиллы | `.openclaw/mcp-servers.json5`, перенести в `~/.openclaw/openclaw.json` вручную |

- **Индекс** — блок `agent-kit-rules` в `AGENTS.md`: имя, описание, область и путь каждого правила (тексты
  в `.agents/rules/`), а для Hermes и OpenClaw — каждой роли (`.agents/roles/`). Приватные правила и роли
  перечислены в приватном `.agents/private-index.md` и никогда — в `AGENTS.md`.
- **Контекст** попадает в `.cursor/context/` для Cursor и в `.agents/context/` для остальных.
- **`.github/`** принадлежит проекту: там пишутся и удаляются только `instructions/`, `agents/`,
  `hooks/agent-kit.json` и `mcp.json`, никогда `workflows/`.
- **OpenCode** получает `.opencode/opencode.json`; ваш собственный `opencode.json` в корне не трогается.
- **OpenClaw** — личный агент со своим рабочим пространством. Проект он видит, только если пространство
  указывает на папку проекта (`agents.defaults.workspace` в `~/.openclaw/openclaw.json`).
- **Hermes** загружает только `AGENTS.md`: не держите в проекте `.hermes.md`, иначе Hermes загрузит его.
  Свежие версии подхватывают `.agents/skills/` после `hermes skills trust` в проекте.
- Copilot и OpenCode читают ещё и `.claude/skills/`: если среди targets есть `claude`, они видят две
  одинаковые копии каждого скилла (тот же принятый компромисс, что у Cursor).
- Проекты с `hermes`, синхронизированные версией 1.2.0, при первом `sync` переезжают из `.hermes/rules/`,
  `.hermes/agents/` и блока `agent-kit-hermes` в общий индекс.

### Автоматическая перегенерация

`sync` быстрый и идемпотентный, поэтому его можно запускать при любом возможном изменении. Уровни
включаются ключом `"autoSync"`:

| Уровень | Кто запускает `sync` | Где |
|---------|----------------------|-----|
| `"session"` | сам инструмент при старте сессии, а в Claude Code и Cursor ещё и после правки файла в слое | `.claude/settings.json`, `.codex/hooks.json`, `.cursor/hooks.json`, `.github/hooks/agent-kit.json` |
| `"commit"` | git: `check --strict` перед коммитом, `sync --quiet` после merge и checkout | `.git/hooks/` (или `npx multi-agent-kit hooks install`) |
| `"watch"` | `npx multi-agent-kit watch`, процесс, который вы запускаете сами | ваш терминал |

- Хуки вызывают `<cli> sync --quiet`: одна строка только при изменениях, без обращения к git-источникам,
  и сессия никогда не падает (ошибки — в stderr, код выхода 0).
- В `.claude/settings.json`, `.codex/hooks.json` и `.cursor/hooks.json` могут быть ваши настройки: kit
  добавляет и удаляет только свои записи и не трогает остальные ключи.
- Существующие git-хуки не заменяются: kit вставляет помеченный блок после shebang, `hooks uninstall`
  убирает только его. При `core.hooksPath` (husky и т. п.) печатаются строки, которые нужно добавить.
- У OpenCode, Kimi Code, Hermes и OpenClaw нет хуков уровня проекта: используйте `commit` или `watch`.
- Codex запускает хуки проекта только в доверенных проектах и после одобрения в `/hooks`.
- Корневой конфиг монорепозитория может лежать в папке, которая не является git-репозиторием. Тогда
  приватные файлы там ничем не исключаются, а `hooks install` сообщает, что ставить некуда.

### Ссылки между элементами

Ссылки между элементами kit-а пишите относительными путями внутри слоя: `../context/adr.md`,
`../skills/tool/SKILL.md`. `sync` переписывает их под папку каждого инструмента. Ссылку на файл проекта
начинайте с `{{mak.root}}` (`{{mak.root}}docs/decisions/0001-ADR.md`): это путь от сгенерированного файла
до корня проекта, в том числе когда корень монорепозитория собирает элемент из подпроекта. `lint`
предупреждает о ссылках за пределы слоя, `sync` — о сгенерированных ссылках, которые никуда не ведут.

### MCP-серверы с локальными значениями

MCP-описания в слое коммитятся, поэтому в них только имена переменных окружения, без значений; `lint`
отклоняет секреты. Значения каждая машина задаёт через окружение в синтаксисе MCP-конфига инструмента
(например, `${VAR}` в `.mcp.json` Claude Code). Написанный вручную `.cursor/mcp.json` или `.mcp.json`
`sync` не перезаписывает: он останавливается и просит перенести серверы в `mcp/<name>.json` локального слоя.

## Все команды

| Команда | Что делает |
|---------|------------|
| `sync [--update] [--take-over] [--quiet]` | генерирует файлы; `--update` сначала обновляет git-источники; сообщает об элементах, добавленных вручную; `--quiet` — для хуков |
| `check [--strict]` | режим CI: ничего не меняет, падает, если сгенерированные файлы устарели или приватные файлы отслеживаются git; `--strict` — ещё и при элементах, добавленных вручную |
| `watch` | перегенерирует при каждом изменении конфига, локального слоя или источника, подключённого через `path` |
| `hooks install` / `hooks uninstall` | добавляет или убирает блок kit-а в `.git/hooks` (`pre-commit`, `post-merge`, `post-checkout`) |
| `list [--long] [--enabled] [--json]` | каталог каждого источника (публичный, командный, приватный): паки, элементы и их состояние здесь |
| `add <pack\|item>… [--targets a,b]` / `remove <pack\|item>…` | ставит паки или отдельные элементы одной командой: без конфига создаёт минимальный (`"packs": []`, инструменты по найденным в проекте папкам) и синхронизирует; с конфигом равны `enable` / `disable` |
| `enable <pack\|item>…` / `disable <pack\|item>…` | включает или выключает паки или отдельные скиллы/агентов/правила, затем один раз синхронизирует |
| `adopt <file>…` | копирует ручные правки сгенерированных файлов обратно в источник |
| `adopt --new [--to local\|source:pack] [--from .claude]` | переносит скиллы/агентов/правила, добавленные вручную, в слой и генерирует их для каждого инструмента |
| `delete <item> [--yes]` | удаляет элемент из записываемых источников, выходных файлов и ручных копий (без `--yes` — предпросмотр) |
| `lint [dir] [--deny file]` | проверяет паки: метаданные, ссылки, секреты, запрещённые слова |
| `decisions pending` | открытые и отложенные пункты ASK-HUMAN без изменения файлов |
| `decisions create TYPE scope topic` / `decisions index` | нумерованные документы BRD / TASK / ASK-HUMAN / TESTS / RFC / ADR / OPS |
| `init` | создаёт `multi-agent-kit.json` (переиспользует устаревшую папку `agent-kit/`) |
| `create <dir> [--name] [--install] [--no-git]` | начинает проект из шаблона (это вызывает `create-multi-agent-project`) |
| `new-kit <dir> [--public]` | начинает приватный или командный источник паков |

Команды, которые работают с проектом, принимают `--root <dir>`, чтобы запуститься в другой папке.

### Как выбрать документ проекта

Спроси у `/adr`, какой документ подойдёт. На вопрос скилл ответит без записи файлов.
Для общих бизнес-требований используй BRD, для конкретной работы с проверками — TASK.
В TESTS свяжи сценарии фичи с автотестами и командами запуска. Для каждого бага проверь,
что один и тот же тест падает до исправления и проходит после него.
Согласованный RFC можно реализовать напрямую. ADR фиксирует архитектурный выбор,
который влияет на дальнейшую разработку.

```bash
npx multi-agent-kit decisions create BRD platform returns
npx multi-agent-kit decisions create TASK web refund-button
npx multi-agent-kit decisions create TESTS web refunds
npx multi-agent-kit decisions index
```

Новые ADR по умолчанию получают статус `proposed`. Для уже принятого решения добавь
`--status accepted`. После редактирования документа обнови индекс. Бизнес-требования, покрытие тестами,
открытые и закрытые задачи показаны отдельно. Подробнее в [памятке](packs/development/context/decisions.md).

## Паки в этом npm-пакете

Спросите у `/adr` «Что я забыл сделать перед выпуском?». Журнал ASK-HUMAN хранит вопросы
из чата, ручные шаги, последствия для продакшена и историю ответов в одном файле на постановку.
Команда `decisions pending` проверяет заголовки пунктов в настроенном каталоге и его подпапках,
даже если задача закрыта. См. [формат и статусы](packs/development/context/decisions.md#ask-human--вопросы-и-действия-человека).

Чтобы собрать требования в чате, вызовите `/brd` в клиентах с командами или попросите `brd-agent` оформить идею. Например, «Подготовь BRD, задачу дизайнеру и план проверок для нового экрана». Агент `design-agent` собирает кликабельный прототип по документу, например «Реализуй дизайн по TASK-0010», и вписывает относительные ссылки на него в BRD, TASK и RFC этого запроса. Прежние имена пака `decisions` и `mak:decisions` поддерживаются. Ключ конфигурации и команда CLI по-прежнему называются `decisions`.

Попросите `adr-agent` или вызовите `/adr` для проектирования изменения по задаче или RFC. Агент сверит код и дизайн, опишет БД, миграции, контракты и ограничения для будущей разработки. Действующий план TESTS по теме он дополнит. Чтобы создать ADR и новый TESTS с номером исходника, укажите в `--from` точное имя файла из каталога Decisions.

```bash
npx multi-agent-kit decisions create ADR web refunds --from 0042-TASK-web-refunds.md
npx multi-agent-kit decisions create TESTS web refunds --from 0042-TASK-web-refunds.md
npx multi-agent-kit decisions create OPS web refunds --from 0042-TASK-web-refunds.md
npx multi-agent-kit decisions create ASK-HUMAN web refunds --from 0042-TASK-web-refunds.md
npx multi-agent-kit decisions pending
```

В новом чате напишите `/dev Реализуй TASKS-0042` или обратитесь к [`dev-agent`](packs/development/agents/dev-agent.md) по имени. Агент изучит правила проекта, реализует изменение вместе с регрессионными тестами, дополнит TESTS, запишет уточнения архитектуры в ADR и опыт внедрения в OPS. Новые ADR и OPS сохраняют номер задачи или RFC. OPS можно создать до появления ADR.

| Пак | Содержимое |
|-----|------------|
| `core` | рабочий процесс agent-kit, `/do`, `/refresh-context`, `/summary`, агент `search` |
| `development` | BRD / TASK / ASK-HUMAN / TESTS / RFC / ADR / OPS и необязательная STRATEGY, `/adr`, `/brd`, `/dev`, `/full-cycle`, `brd-agent`, `design-agent`, `adr-agent`, `security-agent`, `dev-agent`, `full-cycle-agent`, агент `decision-review`, скилл `threat-review` |
| `thinking` | `exothinking` — партнёр по мышлению для открытых задач |
| `product` | `jobs-to-be-done`, `octalysis`, `nudge`, `user-best-practices-and-habits`, `presentation`, `state-transitions` |
| `growth` | `seogeo`, `internet-marketing`, `micro-markup` (Open Graph, JSON-LD) |
| `safety` | `secure-by-design`, `legal` (российское и международное право для цифровых продуктов) |
| `design` | `design` (скилл-маршрутизатор) и два внешних скилла из репозиториев их авторов: `design-taste-frontend` ([Taste Skill](https://github.com/Leonxlnx/taste-skill)) и `emil-design-eng` ([Эмиль Ковальски](https://github.com/emilkowalski/skills)) |

## Участие

Новые скиллы и исправления приветствуются: см. [CONTRIBUTING.md](CONTRIBUTING.md) и
[формат паков](docs/pack-format.md).

## Лицензия

[MIT](LICENSE)
