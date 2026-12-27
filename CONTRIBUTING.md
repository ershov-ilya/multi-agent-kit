# Contributing

Thanks for improving multi-agent-kit. Most contributions are skills: knowledge bases and workflows
that make agents better at product, engineering and thinking work.

## Adding or changing a skill

1. Pick the pack that fits (`product`, `growth`, `safety`, `thinking`, …) or propose a new one in
   an issue first. The kit has two editions: English in `packs/` and Russian in
   `multi-agent-kit-ru/packs/`. The maintainers write in Russian first and translate, so a change
   to an existing skill goes into both files and bumps `metadata.version` in both (the rules are
   in [AGENTS.md](AGENTS.md), "Languages and locales"; terms in
   [docs/translation-glossary.md](docs/translation-glossary.md)). A new skill in English only is
   welcome: put it in `packs/`, it is used under every locale. A fix of the English wording alone
   is a PATCH bump of the English file.
2. Follow the [pack format](docs/pack-format.md): `packs/<pack>/skills/<name>/SKILL.md`, folder name
   equals `name`, description under 1024 characters that says **when** to use the skill,
   `metadata.version: "1.0.0"` in the frontmatter.
3. Keep `SKILL.md` short: the algorithm and the map. Move details to `references/`.
4. Write in your own words. Summarise books, talks and courses; do not paste them. Cite sources. Do
   not publish someone else's methodology without the author's permission.
5. No personal data, client names, internal hostnames, IPs or secrets. Use `{{vars.*}}` with neutral
   defaults in `pack.json` for anything environment-specific.
6. Run the checks:

   ```bash
   npm test
   npm run lint
   ```

7. In the pull request, list three or four requests that should trigger the skill and one that
   should not.

## Changing the engine

The engine has no runtime dependencies and targets Node.js 20+. Add a test in `test/` for every
behaviour change. Generated output must stay deterministic: running `sync` twice gives no diff.

## Releases

Maintainers run `npm run version:patch`, `version:minor` or `version:major` on a clean tree: it bumps
the three packages — `multi-agent-kit`, `multi-agent-kit-ru` and `create-multi-agent-project` — with
their dependencies on the kit, commits `release: vX.Y.Z` and tags it. Before that:
`npm run lint:translations` must be clean (no translation behind its original). Then
`git push --follow-tags` and publish to npm in this order: `multi-agent-kit`, `multi-agent-kit-ru`
(from its folder), `create-multi-agent-project`.
