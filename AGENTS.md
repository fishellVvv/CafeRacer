# AGENTS.md

## Project overview

CafeRacer is the final project for the Higher Technician in Web Application Development (DAW) by Víctor García Vigil.

This repository contains both the project source code and the stable internal documentation used to define, design, implement and validate the application.

The stable project documentation is located in `docs/` and must be treated as the main functional and technical source of truth.

## Primary instructions for agents

Before modifying code or documentation or making any functional, technical or structural decision, consult only the relevant sections of the affected documentation in `docs/`. Use `docs/00_indice.md` when needed to locate the applicable references. Reuse documentation already reviewed in the current context when it remains valid; do not repeat broad reviews for each intervention.

Do not start implementing based only on assumptions, partial memory or inferred behaviour.

If a task affects a feature, business rule, permission, entity, interface or workflow, first identify the applicable stable definitions and review any relevant sections not already available in the current context.

At minimum, consider these documents when relevant:

- `docs/01_contexto_y_alcance.md`
- `docs/02_actores_y_permisos.md`
- `docs/03_requisitos_rftp.md`
- `docs/04_casos_de_uso.md`
- `docs/05_modelo_de_datos.md`
- `docs/06_arquitectura.md`, the technical reference for confirmed AT decisions
- any later stable document added to `docs/`

Later confirmed decisions in stable documentation take precedence over older planning material where they provide a subsequent definition. The validated preliminary proposal remains a baseline where no later definition exists.

Preserve the confirmed functional rules, actors and permissions, data model and architectural decisions. Distinguish them from explicitly pending design details, configuration, implementation and verification; documentary closure does not resolve those details or prove execution.

## Source of truth and priority

Use this priority order for CafeRacer decisions:

1. Stable documentation in `docs/`
2. Explicit instructions in the current task
3. Existing implementation, only when it reflects or complements documented decisions

Do not invent new functionality, business rules, permissions, entities or flows unless the current task explicitly requires proposing them.

If documentation is missing, ambiguous or contradictory, stop and report the issue instead of silently deciding on your own.

## Scope control

Keep the project realistic for a DAW final project.

Prefer solutions that are:

- understandable
- maintainable
- academically justifiable
- consistent with the documented scope

Avoid unnecessary complexity, overengineering, speculative abstractions and dependencies that do not provide clear value.

Do not expand the project scope just because an implementation idea seems attractive.

## Repository structure

Follow the confirmed physical conventions in [AT-14](docs/06_arquitectura.md#convenciones-físicas-confirmadas), [AT-06](docs/06_arquitectura.md#41-at-06--organización-interna-del-backend-por-módulos-funcionales), AT-16 and AT-17 before adding or moving files. They define component ownership and colocation, shared ancestors, responsibility-based backend modules, `.js` ESM files (`.jsx` for React) and separate frontend/backend test support. The technical documentation is the stable source; do not create alternative layouts or duplicate helpers to avoid imports.

The [evidence policy](docs/12_auditoria_de_evidencias.md) is approved. Version executable tests, validators, migrations, fixtures, seeds and required input data. Routine results belong in ignored `<workspace>/test-results/<suite>/latest.json`, overwritten on each execution; Playwright owns `frontend/test-results/playwright/`. Never accumulate or automatically version routine reports or screenshots. Exceptional retention requires an explicit justification and user review.

Verification must use independently approved technical references and direct checks, never historical execution reports as operational inputs. Preserve exhaustive catalogue and effective-privilege checks; do not replace them with counts or generate expectations from the inspected database. Review changes to `backend/db/verification-contract.js` explicitly. CLI modules must not connect, read private configuration or write results merely because they are imported. Destructive reconstruction and privilege tests require an authorized isolated test database.

Recover removed historical results from the documented Git commit and original path; do not create archive folders or rewrite historical hashes. Current runs identify their actual sources and limits, without being attributed to earlier harnesses. At block closure, preserve relevant conclusions and incidents in the development log, with commands and results, rather than duplicating execution reports.

## Traceability

Maintain traceability whenever possible: **Requirement → Function → Task → Test → Code → Commit**

When working on a change, identify the related requirement or use case if it is known.

Use `docs/03_requisitos_rftp.md` and `docs/04_casos_de_uso.md` as the main references for this traceability. Consolidate links between implemented work, planned tests, actual code, execution evidence and available user-created commits at block closure.

## Working method

Use bounded, verifiable changes within an iterative block: **definition → design → implementation → focused tests → review → block closure → user commit and publication**. Do not mix unrelated changes unless clearly necessary.

### DEVELOPMENT (default)

- Consult only the documentation sections relevant to the requested change.
- Implement the requested scope and add or update tests where necessary.
- Run focused tests and other checks justified by the change's risk.
- Do not automatically update the development log, planning, RFTP or other documents for each intermediate change. Update documentation when explicitly requested or necessary to prevent an unsafe or misleading instruction; otherwise consolidate it at block closure.
- Do not routinely run full suites, E2E tests, database reconstructions, general audits or global documentation checks.
- Finish with a brief summary of changes, checks and remaining work.

### SMALL FIX

- Use this mode for a narrowly scoped correction, unless the user requests another mode.
- Apply only the requested correction and verify the result directly.
- Avoid scope expansion, cross-cutting reviews and unnecessary documentation updates.
- Report the correction, its verification and any blocker briefly.

### BLOCK CLOSURE (only when explicitly requested)

- Review the combined changes in the block.
- Run the relevant integration, regression and security checks, reusing valid results under the common rules below.
- Update the development log, planning, traceability and affected documents where needed to reflect the actual state.
- Validate changed Markdown, relevant links and `git diff --check`.
- Prepare a coherent logical unit for the user's manual commit; report evidence, limitations and remaining work.

### Common rules

- Preserve all confirmed functional and technical decisions. Stop and report contradictions or new decisions requiring approval before proceeding with dependent work.
- No mode permits omitting checks necessary for security, authorization, integrity or migrations. Choose verification by risk, even when it exceeds the usual focused checks.
- Reuse valid results for the same code state and relevant environment. Do not repeat costly checks unless changes, failures or unresolved risks invalidate their coverage; identify reused results accurately.
- Keep the existing evidence and temporary-results policy in every mode.
- The user controls staging, commits and publication under the Git policy below.

## Documentation rules

The Markdown files in `docs/` are stable internal project documentation. They are not the final academic report, but they are the main foundation for it.

Before modifying a document in `docs/`:

- review related documents
- avoid contradictions
- avoid unnecessary duplication
- preserve coherence with the rest of the project documentation

Do not present functionality, infrastructure or tests as implemented, executed or verified without evidence. Distinguish planned tests and documentary checks from application test results.

Apply documentation updates according to the active operating mode and authorized scope. When updating related documents, preserve coherence and traceability without duplicating information. Report discrepancies requiring a change to a confirmed decision before making that change; do not silently redefine it.

### Documentation review and block closure

DEVELOPMENT and SMALL FIX do not require a separate final documentation review or automatic tracking updates. Mention known documentary follow-up briefly when relevant, without launching a broader review. Complete explicitly requested documentation work within the task.

At BLOCK CLOSURE, review the block's documentation impact and update [the development log](docs/10_bitacora_de_desarrollo.md) with work actually performed, evidence, limitations and remaining work. Distinguish current execution, reused valid results, historical evidence, controlled doubles, documentary checks and unexecuted checks. Update planning, RFTP, traceability and other affected documents only where their content or status needs to change; do not update every document indiscriminately.

Do not require documenting the task's own commit hash. If it does not exist yet, omit the reference or leave it pending. An available, verified reference may be added during a later substantive documentation update; never require a separate commit solely to record it. Never invent dates, recorded actual hours, test results or commit hashes, or infer execution dates or effort from Git timestamps or estimates.

For BLOCK CLOSURE or explicitly requested documentation work, summarize the documentation reviewed and updated, validation results and any relevant pending references. Intermediate implementation summaries remain brief as specified by their mode.

### Documentation style and validation

Use an academic, objective, precise and impersonal style in project documentation and academic writing:

- Present effort as aggregates by phases, requirements or work blocks.
- Distinguish estimated effort, evidence-backed recorded actual effort and personal availability; do not infer actual effort from estimates.
- Exclude private tracking tools and records, personal routines, daily work schedules, personal circumstances and explanations of private data sources.
- Prefer effort, phases, dependencies, priorities and evidence for academic planning; avoid unnecessary internal chronologies.
- Reserve exact dates for official academic milestones or justified technical evidence; avoid unnecessary dates of internal reviews and decisions.
- Never invent actual hours, costs, implementation, test or deployment results from estimates.
- Preserve confirmed decisions and technical traceability through requirements, tasks, tests, verifiable results, deliverables and Git.

If some information is still unknown, mark it clearly as pending instead of inventing it.

Use one physical line per continuous prose paragraph in Markdown, regardless of its length. Do not insert manual line breaks to enforce character limits. Preserve Markdown's semantic structure, including headings, separate paragraphs, list items, tables, blockquotes and code blocks, as well as explicit line breaks with a visual or semantic purpose. Apply this convention to all future documentation changes.

Whenever you create or modify Markdown files, run Markdownlint on every changed `.md` file using the project's active rules and configuration before completing the task. Check all enabled rules, not only those motivating the change. Fix warnings introduced by your changes without disabling rules to hide them, while preserving content, links, anchors, document structure and existing decisions. Identify and report pre-existing or out-of-scope warnings without unsolicited bulk corrections.

In the final summary of each documentation task, state the validation command or method and its actual result. If validation cannot run, explain why; never claim Markdownlint passed without running it.

## Language conventions

Use these conventions unless the current task explicitly requires otherwise:

- stable project documentation in `docs/`: **Spanish**
- academic writing and memory-related content: **Spanish**
- commit messages: **English**
- code, identifiers and technical naming: **English**
- agent operational instructions such as this file: **English**

Keep the language clear, precise and concise.

## Technical expectations

CafeRacer must demonstrate DAW-related competencies, so implementations should consider, when applicable:

- frontend and backend separation
- API design
- relational database design
- authentication
- role-based authorization
- validation
- business rules
- security
- testing
- deployment readiness
- version control discipline

Apply appropriate safeguards in implementation, especially around:

- authentication and authorization
- ownership restrictions
- input validation
- relational integrity
- secure credential handling
- error handling
- protected administrative actions

Never expose secrets or credentials in source code.

## Git conventions

The user manually runs `git add`, `git commit` and `git push`. Do not include staging, commits or publication in the agent's task workflow. Read-only inspection and validation such as `git status`, `git diff` and `git diff --check` are permitted.

Do not modify history, force publication or perform Git operations that change repository state without explicit authorization. Suggesting a commit message does not authorize staging, committing or publication.

Use Conventional Commits:

`type(scope): description`

Scope is optional.

Common types:

- `feat`
- `fix`
- `docs`
- `refactor`
- `test`
- `style`
- `chore`
- `build`
- `ci`
- `perf`
- `revert`

Commit messages must be:

- in English
- lowercase
- brief
- specific
- without a final period

Each commit should represent one logical unit of change.

## Agent behaviour expectations

Follow the selected operating mode and reuse valid context and verification results. Keep intermediate work focused; do not turn a small correction into a block closure. Mention affected requirements, documentary follow-up or pending decisions only when useful for understanding the change.

If the request is underspecified and the missing detail could affect functional correctness, stop and ask for clarification or report the ambiguity instead of guessing.
