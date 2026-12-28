# Changelog

Notable changes, newest first. The plugin follows semantic versioning: the
settings surface and the config it writes are the public contract.

## 0.2.5

Support for DSH 0.4.0-rc.1. The plugin was refused at startup on the new runtime:
`incompatible with dsh 0.4.0-rc.1: requirements {"engines.dsh":"^0.3.0-rc.4"}`.

- Widened `engines.dsh` to `^0.4.0-rc.1` (the running runtime, prerelease suffix
  included; the old range was bounded to 0.3.x).
- Migrated the client's associated-service key from `remote.settings` to
  `remote:settings` (DSH 0.4.0-alpha.1 upgrade guide: Cordis associated service
  keys use `:` instead of `.`). The property access `ctx.remote.settings.*`
  stays dotted, as the guide says. The runtime still normalizes old dotted
  keys, but that compatibility layer is on its way out.
- Checked the rest of the 0.3.0-rc.4 -> 0.4.0-rc.1 guide items against the
  plugin's surfaces: no other change applies (no `ctx.on` boolean options, no
  timer/std:timer, no workspace/forge/agent-loop/session-search surfaces, no
  LLM map declarations; `settings.section`, `connection.rpc.call`,
  `llm.resolveModelInfo` unchanged).

## 0.2.4

Support for DSH 0.3.0-rc.4. The plugin was refused at startup on the new runtime:
`incompatible with dsh 0.3.0-rc.4: requirements {"engines.dsh":"^0.2.1-rc.2"}`.

- Widened `engines.dsh` to `^0.3.0-rc.4` (the running runtime; the old 0.2.x range
  excluded every 0.3 release).
- Client plugins now run on React 19 (DSH 0.2.3-alpha.2 upgrade guide item
  "Client plugins run on React 19"). `peerDependencies.react` is `^19.3.1` and
  `@types/react` is `~19.3`; the client typechecks against the React 19 types
  and uses no API React 19 removed (hooks and `ReactNode` only, React stays
  external in the bundle).
- Checked the remaining 0.2.1-rc.2 -> 0.3.0-rc.4 guide items against the
  plugin's surfaces: `settings.section` still exists (only
  `settings.plugins.tab` was removed), `connection.rpc.call` and the host
  `connection` registration are unchanged, `llm.resolveModelInfo` is unchanged.
  The new client module `meta` (stylesheet descriptors) is optional - a bundle
  without it still loads - so the client build is unchanged.

## 0.2.3

Follow-up to 0.2.2 — the selection was still picking reseller guesses when the
vendor's own entry existed under a longer name.

- **Exact match stopped the search too early.** A gateway names a model by its
  family (`nemotron-3.5-super-vl`) and only resellers use that
  exact id, so the exact lookup matched them and returned — never seeing the
  vendor's `nvidia/nemotron-3.5-super-vl-120b-a12b`, which is
  first-party and correct. When the exact group contains no first-party entry,
  a first-party entry whose name contains the key is now preferred. Guarded to
  keys of 12+ characters so `gpt-4` cannot be rescued into `gpt-4o`.
- **Ties now take the smaller value.** Two plausible numbers with no majority
  used to resolve to the larger one; understating a limit costs some capacity,
  overstating it makes requests fail, so the conservative value wins.

Result on the reported model: `nemotron-3.5-super-vl`
now resolves to nvidia's 1048576 / 8192 instead of 1000000 / 500000.

## 0.2.2

Fixes a bad capability value written for models carried by many resellers.

- **An impossible output cap could win.** `deepseek-v4.1-flash-1017` is listed by
  27 providers with very different numbers; several publish `output` equal to
  `context` (1048576/1048576), which cannot be real — a reply would consume the
  entire window with no room for the prompt. Every reseller scored the same, so
  the choice fell to whichever provider sorted first alphabetically, and one of
  those outliers won. That model got `maxTokens` = 1048576 in the config.
- Selection now drops entries whose output cap is at or above the context window,
  then prefers the value most providers agree on (the common output cap, then the
  common context) rather than the alphabetical winner. First-party entries still
  outrank consensus, so a vendor's own numbers win when they exist.
- `capabilitiesOf` no longer writes `maxTokens` when it equals or exceeds the
  context window, even if it is the only value available: a doubtful cap is left
  unset (adapter default applies, and the table shows an empty editable cell)
  instead of being written as fact.
- Sweep over the 74 matched models in a real config: models whose written output
  cap was >= context went from several to zero.

## 0.2.1

Documentation only — no code or behaviour change.

- The README shipped with 0.2.0 still described the pre-release state, so the
  npm page showed a milestone table saying publishing was pending while 0.2.0
  was already `latest`. It now matches the code: nine match rules, the editable
  capability cells, the fixed-width table, and 61 tests / 26 packaging checks.
- `P2.9` (layout and hand editing) and `F15.1`–`F15.5` (the rules that work
  follows) are recorded in the plan and requirements.

## 0.2.0

Everything below landed after 0.1.0 was published, so 0.1.0 users see the
capability fill only — no renaming, no reordering, and the older matcher.

### Added

- **Name redirect.** Every model gets `【vendor】 name`, taking the vendor from
  the id prefix and falling back to `【other】` when there is none. Runs over all
  models at once, keeps the id untouched, and is idempotent.
- **Ordering.** Two modes, both vendor-first then by name: by id prefix, or by
  the `【vendor】` group. Written together with the config so the order is a
  choice, not an artifact of load order.
- **Editable capability values.** Context, output and image can be typed
  directly in the table, including for models the catalog never listed — those
  now get a row instead of sitting in a read-only list. A typed value is marked
  blue, overlays the catalog value, and is applied even with overwrite off.
- **Matching rules**, in the order they run:
  - version separators folded both ways (`.` / `-` / `_`), so
    `sensenova-6-8-flash-lite` reaches `sensenova-6.8-flash-lite`
  - variant markers stripped (27 suffix words, `:route` tags, build numbers)
  - a reseller's namespace peeled off (`sn-glm-5-3` → `glm-5-3`), accepted only
    when what remains matches exactly
  - a label's word gaps read as dashes (`Qwen3.8 Flash` → `qwen3.8-flash`)
  - display names, then aliases, as the last resorts

### Fixed

- **Renaming then reordering lost the new names.** The held descriptor kept the
  pre-write models, and anything that rebuilt the list from it put the old names
  back. A write now updates both, and writers read a synchronous mirror of the
  list so two clicks in a row cannot race.
- **Casing could hand a model to a reseller.** A verbatim id match returned only
  that casing's entries, so `scnet-token-plan` (which capitalises like the label)
  beat `alibaba` even though alibaba is first-party and had more facts.
- **A column header rendered as `colName`.** The dictionary lacked the key and
  the lookup fell back to the key itself. A test now fails when the UI asks for
  a key either dictionary lacks.
- Table fits the panel instead of scrolling sideways: fixed layout with
  proportional columns, wrapping ids and names.

### Tests

61 unit tests (`rename` 11, `match` 29, `sort` 6, `write-merge` 6, `locale` 3,
`fields` 6) plus 25 packaging checks, all offline.

## 0.1.0

First release: query models.dev for context window, output cap, image support
and reasoning efforts, and write the selected rows into a provider's model list.
