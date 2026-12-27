# multi-agent-kit-ru

Русская редакция [multi-agent-kit](https://github.com/ershov-ilya/multi-agent-kit): скиллы, агенты,
правила, команды и шаблон проекта на русском языке.

multi-agent-kit настраивает проект для работы с несколькими ИИ-агентами: оркестратор, который
раздаёт задачи, субагенты по зонам проекта и нумерованные записи решений. Всё это собрано из
обычных скиллов, агентов, правил и команд, которые пишутся один раз, а `sync` генерирует из них
файлы для Claude Code, Cursor и Codex (а по запросу — для GitHub Copilot, OpenCode, Kimi Code,
Hermes и OpenClaw).

С версии 2.0 kit по умолчанию английский. Этот пакет — **локаль `ru`**: он кладётся поверх
английских паков и заменяет их элементы русскими с тем же именем. Русские тексты — оригиналы:
скиллы сначала пишутся по-русски, потом переводятся на английский. Три пака, `product`, `growth` и
`safety`, пока существуют только здесь.

Полное описание движка, конфига и всех команд — в [основном README](https://github.com/ershov-ilya/multi-agent-kit#readme) (на английском).

## Как включить

**Агент делает это сам.** Если вы пишете агенту по-русски, а в `multi-agent-kit.json` нет ключа
`locale`, агент скажет, что kit можно переключить на русский, и выполнит команду. В общем
репозитории он сначала спросит.

**Вручную, в проекте с `package.json`:**

```bash
npm i -D multi-agent-kit multi-agent-kit-ru
npx multi-agent-kit locale ru
```

Команда записывает `"locale": "ru"` в `multi-agent-kit.json` и выполняет `sync`. В монорепозитории
она ставит ключ в корневой конфиг и во все подпроекты, где ключа ещё нет.

**Новый проект сразу на русском:**

```bash
npx -y multi-agent-kit-ru@2 create my-app --install
```

**Один скилл в любой папке**, в том числе без `package.json`:

```bash
npx -y multi-agent-kit-ru@2 add seogeo                                            # установщик kit
npx skills add ershov-ilya/multi-agent-kit/multi-agent-kit-ru --skill seogeo      # сторонний CLI skills
```

Первая команда создаёт минимальный `multi-agent-kit.json` (`"locale": "ru"`, `"packs": []`, нужный
скилл) и ставит скилл для найденных в проекте инструментов. Вторая привозит только файлы скилла.

### Какой `cli` писать в проекте без `package.json`

`multi-agent-kit-ru` — это ещё и команда: тот же движок, который видит русскую редакцию рядом с
собой. В папке без `package.json` (заметки, хранилище Obsidian, проект не на JavaScript) вызывайте
kit так и запишите это в конфиг, чтобы агенты запускали ту же команду:

```json
{
  "locale": "ru",
  "cli": "npx -y multi-agent-kit-ru@2"
}
```

`add` и `locale ru` пишут этот `cli` сами. Команда `npx -y multi-agent-kit@2` в таком проекте
русскую редакцию не найдёт и остановится с подсказкой.

Если источник kit подключён к проекту по `path` на локальный клон репозитория, русская редакция
берётся из папки `multi-agent-kit-ru/` этого клона, и `cli` может быть любым.

### Вернуться на английский

```bash
npx multi-agent-kit locale en      # явный выбор английского: агент больше не предложит переключиться
npx multi-agent-kit locale none    # убрать ключ
```

Пока включён пак или скилл, которого нет на английском, переключение остановится и назовёт его.

## Что внутри

| Пак | Содержимое | Английская версия |
|-----|------------|-------------------|
| `core` | рабочий процесс kit для агентов, `/do`, `/refresh-context`, `/summary`, агент `search`, скилл `design-agent-pack` | есть |
| `development` | процесс решений (BRD, TASK, ASK-HUMAN, TESTS, RFC, ADR, OPS и необязательная STRATEGY), `/brd`, `/adr`, `/dev`, `/full-cycle`, `brd-agent`, `design-agent`, `adr-agent`, `security-agent`, `dev-agent`, `full-cycle-agent`, `decision-review`, скилл `threat-review` | есть |
| `thinking` | `exothinking` — партнёр по мышлению для открытых задач | есть |
| `design` | `design` (скилл-маршрутизатор) и два внешних скилла из репозиториев их авторов: `design-taste-frontend` ([Taste Skill](https://github.com/Leonxlnx/taste-skill)) и `emil-design-eng` ([Эмиль Ковальски](https://github.com/emilkowalski/skills)); внешние скиллы остаются на языке автора | есть |
| `product` | `jobs-to-be-done`, `octalysis`, `nudge`, `user-best-practices-and-habits`, `presentation`, `state-transitions` | пока нет |
| `growth` | `seogeo`, `internet-marketing`, `micro-markup`, `social-media-and-personal-brand` | пока нет |
| `safety` | `secure-by-design`, `legal` | пока нет |

По умолчанию включён только `core`. Проект получает ровно те паки, которые перечислил.

### Скиллы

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

Большинство скиллов самодостаточны. Некоторые ссылаются на соседей (`../legal/SKILL.md`); ссылка
работает, когда сосед тоже установлен, поэтому ставьте их набором:

```bash
# запуск сайта: поиск, превью ссылок, юридические страницы
npx -y multi-agent-kit-ru@2 add seogeo micro-markup legal
npx skills add ershov-ilya/multi-agent-kit/multi-agent-kit-ru --skill seogeo micro-markup legal

# internet-marketing со всем, на что он ссылается
npx -y multi-agent-kit-ru@2 add internet-marketing seogeo micro-markup social-media-and-personal-brand \
  jobs-to-be-done nudge octalysis user-best-practices-and-habits legal secure-by-design

# social-media-and-personal-brand со всем, на что он ссылается
npx -y multi-agent-kit-ru@2 add social-media-and-personal-brand internet-marketing seogeo micro-markup \
  jobs-to-be-done nudge presentation legal
```

**От пробы к kit.** После `add` в проекте уже есть `multi-agent-kit.json`:

```bash
npx -y multi-agent-kit-ru@2 list --long      # что ещё доступно, с языком и версией каждого элемента
npx -y multi-agent-kit-ru@2 add growth       # пак целиком
npx -y multi-agent-kit-ru@2 add core         # процесс kit: /do, /summary, агент search
```

## Как это устроено

- Русский элемент заменяет английский с тем же именем целиком, со всеми его файлами. Элемент без
  русской версии остаётся английским; `list --long` помечает такие как `[en, not translated]`.
- Имена паков и элементов в конфиге не меняются: `"packs": ["core", "growth"]`,
  `"include": ["mak:growth/skills/seogeo"]`. Источник в селекторе — всегда `mak`.
- В маркере сгенерированного файла виден слой: `Source: mak-ru:growth/skills/seogeo/SKILL.md`.
- Строки самого движка (индекс правил в `AGENTS.md`, шаблоны документов Decisions, `ACTIVE.md`,
  вывод `decisions pending`) с локалью `ru` русские, как в версиях 1.x.
- Командные и приватные киты локаль не затрагивает: они остаются на том языке, на котором написаны.
- У каждого скилла в frontmatter есть `metadata.version`. `lint` сравнивает версии русского
  оригинала и английского перевода и предупреждает, когда перевод отстал.

## Обновление с 1.x

- Добавьте `"locale": "ru"` в `multi-agent-kit.json` (в монорепозитории — командой
  `multi-agent-kit locale ru` в корне: она расставит ключ по подпроектам). Проект с `package.json`
  ставит ещё и этот пакет: `npm i -D multi-agent-kit-ru`.
- Без ключа `sync` перегенерирует элементы kit на английском и один раз предупредит об этом. Конфиг,
  в котором перечислены `product`, `growth` или `safety`, без локали остановит `sync` с сообщением:
  ничего не пропадает молча.
- В проекте без `package.json` замените `"cli": "npx -y multi-agent-kit@1"` на
  `"cli": "npx -y multi-agent-kit-ru@2"`.
- С включённой локалью тексты остаются прежними. Меняются пометки `Source:` в сгенерированных
  файлах (`mak:` → `mak-ru:`), в скиллах появляется `metadata.version`, а в правиле
  `agent-kit-workflow` — абзац «Язык kit-а».

## Участие

Новые скиллы и исправления приветствуются: см. [CONTRIBUTING.md](https://github.com/ershov-ilya/multi-agent-kit/blob/main/CONTRIBUTING.md) и
[формат паков](https://github.com/ershov-ilya/multi-agent-kit/blob/main/docs/pack-format.md). Правила двух языков — в [AGENTS.md](https://github.com/ershov-ilya/multi-agent-kit/blob/main/AGENTS.md):
русский текст — оригинал, после смысловой правки поднимите его `metadata.version`.

## Лицензия

[MIT](LICENSE)
