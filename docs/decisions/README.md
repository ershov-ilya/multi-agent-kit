# Decisions

Proposals (RFC) and decisions (ADR) about multi-agent-kit itself.

| ID | Document | Status |
|----|----------|--------|
| 0001 | [RFC: multi-root monorepos](0001-RFC-engine-monorepo-subprojects.md) | implemented in 1.1.0 |
| 0002 | [RFC: the same agent or skill seen twice by one tool](0002-RFC-engine-cross-tool-duplicates.md) | implemented in 1.1.0 (A + C), Cursor checks pending |
| 0003 | [OPS: skill social-media-and-personal-brand in pack growth](0003-OPS-growth-social-media-skill.md) | first version committed; continued in 0004 |
| 0004 | [OPS: social-media review and integration](0004-OPS-growth-social-media-review.md) | full review pass and source audit done; live pilot and quarterly refresh (Feb 2027) pending |
| 0005 | [RFC: eight target tools, automatic regeneration, rules index](0005-RFC-engine-more-targets-and-auto-sync.md) | implemented, not released; field check and open questions pending |
| 0006 | [RFC: install one skill with one command — `add` and `npx skills`](0006-RFC-engine-single-skill-install.md) | implemented, not released; `skills` CLI checked on a local copy, install from GitHub pending |
| 0007 | [RFC: external skills in packs and the `design` pack](0007-RFC-engine-external-skills.md) | implemented, not released; `design` ships two external skills (Impeccable left out) |
| 0008 | [RFC: packs as Claude Code plugins](0008-RFC-engine-claude-code-plugins.md) | draft |
| 0009 | [RFC: optional MCPgram connection](0009-RFC-engine-mcpgram-connect.md) | implemented in 2.0.1 for the Russian edition (pack `mcpgram`, entry through Core); not exercised against the live service |
| 0010 | [ADR: English by default, Russian as a locale preset](0010-ADR-engine-locales.md) | accepted; phase 1 implemented in 2.0.0, phase 2 (English `product`, `safety`, `growth`) pending |
| 0010 | [ASK-HUMAN: questions after 2.0.0](0010-ASK-HUMAN-engine-locales.md) | 4 open |
| 0011 | [RFC: the guide skill, the weekly update check and installing every skill with `npx skills`](0011-RFC-packs-guide-skill-and-updates.md) | implemented in 2.0.1 |
| 0011 | [ASK-HUMAN: questions after 2.0.1](0011-ASK-HUMAN-packs-guide-skill-and-updates.md) | 5 open |
| 0012 | [RFC: FEEDBACK, a document for feedback on an implemented request](0012-RFC-development-feedback-documents.md) | implemented in 2.0.1 |
