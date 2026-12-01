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

Avoid unnecessary complexity, overengineering, speculative abstractions and dependencies that do not provide clear value. Prefer the simplest solution that meets the approved requirements and identified risks. Additional sophistication requires a specific, explainable benefit.

CafeRacer is an academic demonstration, not a commercial production service. Preserve appropriate security and data integrity, but do not engineer for exceptional operational scenarios without a concrete project need.

Do not expand the project scope just because an implementation idea seems attractive. Preserve the approved features, architecture, technologies, data model, interfaces and business rules; simplify supporting machinery rather than reducing the product.

## Repository structure

Follow the confirmed physical conventions in [AT-14](docs/06_arquitectura.md#convenciones-físicas-confirmadas), [AT-06](docs/06_arquitectura.md#41-at-06--organización-interna-del-backend-por-módulos-funcionales), AT-16 and AT-17 before adding or moving files. They define component ownership and colocation, shared ancestors, responsibility-based backend modules, `.js` ESM files (`.jsx` for React) and separate frontend/backend test support. The technical documentation is the stable source; do not create alternative layouts or duplicate helpers to avoid imports.

Version the tests, migrations, fixtures, seeds and input data needed for reproducibility. Keep routine results disposable and ignored, using the existing `test-results/` locations; do not introduce archives, historical snapshots or custom evidence systems. Relevant results can be summarized in the development log and traced to code, tests and Git.

The [evidence policy](docs/12_auditoria_de_evidencias.md) defines proportionate checks and historical recovery through Git. The completed simplification removed catalogue fingerprint contracts, custom evidence reporters and redundant legacy runners. Preserve relevant behavioural, permission and integrity coverage when changing tests; do not recreate those auxiliary systems by default.

Keep safeguards for migration destinations, credentials and destructive operations. Run destructive database tests only in an explicitly authorized isolated test database. CLI modules must not connect or mutate data merely because they are imported.

## Testing and verification

Follow [AT-17](docs/06_arquitectura.md#92-at-17--estrategia-de-pruebas) and use Vitest, Supertest, React Testing Library, Playwright and PostgreSQL where they provide evidence of relevant behaviour. No fixed test count, coverage target or requirement to test every feature at every level.

Test important user flows, validation, role and ownership restrictions, business rules and data integrity. Use real PostgreSQL for material relational constraints, transactions and concurrency risks such as preventing double booking or incorrect credit balances. A double or mock is not evidence of real SQL behaviour.

Choose a small, sufficient set of tests for each change. Reuse existing coverage instead of duplicating it. Run broader regression and E2E checks only when the change or a requested block closure warrants them. Do not routinely test remote infrastructure failures, uncertain commit acknowledgements or every hypothetical combination of faults.

Group related tests where practical and run focused tests first when investigating a localized issue. Define browser and integration journeys beforehand; repeat them only when affected by subsequent changes. Store lengthy output in existing temporary results locations and inspect relevant failures and summaries instead of loading complete successful logs into context.

When checks fail, group related failures, correct identified causes without changing tests merely to make them pass, and rerun affected checks. As a general limit, use two correction cycles per issue; if it persists, record its state and report it before further investigation. Clearly identify unresolved security, integrity or functional failures. Do not automatically start additional audits, browser checks or broad reviews after planned verification succeeds.

Do not introduce custom verification frameworks, cryptographic snapshots of the entire schema, exhaustive permission matrices or tests of the test harness without a demonstrated need. A correct migration, focused structural/permission checks and relevant integration tests are normally sufficient. Existing helpers may be simplified or removed when their coverage is redundant, while preserving meaningful security and integrity checks.

If an implementation requires disproportionate auxiliary code or significantly exceeds the requested scope, stop and explain the trade-off before proceeding.

## Traceability

Maintain traceability whenever possible: **Requirement → Function → Task → Test → Code → Commit**

When working on a change, identify the related requirement or use case if it is known.

Use `docs/03_requisitos_rftp.md` and `docs/04_casos_de_uso.md` as the main references for this traceability. Consolidate links between implemented work, planned tests, actual code, execution evidence and available user-created commits at block closure.

## Working method

Use bounded, verifiable changes within an iterative block: **definition → design → implementation → focused tests → review → block closure → user commit and publication**. Do not mix unrelated changes unless clearly necessary.

Before a review, inspect pending Git changes, identify affected modules and behaviours, and select checks according to scope and risk. Reuse valid documentation, inspections and results. Extend the review only for a specific issue, affected dependency or explicit user request.

### DEVELOPMENT (default)

- Consult only the documentation sections relevant to the requested change.
- Implement only the requested scope; add or update tests for relevant behaviour and risks, not speculative cases.
- Run focused tests and checks justified by the change's risk. Reuse valid existing evidence.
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
- Run only the integration, regression and security checks relevant to the block, reusing valid results.
- Record a concise development-log entry and update planning, traceability or other documents only where the actual state requires it.
- Validate changed Markdown, relevant links and `git diff --check`.
- Prepare a coherent logical unit for the user's manual commit; report evidence, limitations and remaining work.

### Common rules

- Preserve all confirmed functional and technical decisions. Stop and report contradictions or new decisions requiring approval before proceeding with dependent work.
- Preserve the checks necessary for security, authorization, relational integrity and migrations, proportionate to identifiable risks. Do not add exotic safeguards or exhaustive verification by default.
- Reuse valid results for the same code state and relevant environment. Do not repeat costly checks unless changes, failures or unresolved risks invalidate their coverage; identify reused results accurately.
- Keep test outputs disposable and distinguish real execution from mocks, historical results and unexecuted checks.
- In the final review summary, briefly report changes, passed, failed and skipped checks, reused evidence, warnings, limitations, Git status and any remaining work.
- The user controls staging, commits and publication under the Git policy below.

## Documentation rules

The Markdown files in `docs/` are stable internal project documentation. They are not the final academic report, but they are the main foundation for it.

Before modifying a document in `docs/`:

- review related documents
- avoid contradictions
- avoid unnecessary duplication
- preserve coherence with the rest of the project documentation

Maintain one authoritative location for each definition or decision. In other documents, give brief context and an internal link instead of copying long explanations. Prefer concise, useful documentation over exhaustive implementation narratives; preserve unique decisions, constraints and traceability.

Do not present functionality, infrastructure or tests as implemented, executed or verified without evidence. Distinguish planned tests and documentary checks from application test results.

Apply documentation updates according to the active operating mode and authorized scope. When updating related documents, preserve coherence and traceability without duplicating information. Report discrepancies requiring a change to a confirmed decision before making that change; do not silently redefine it.

### Documentation review and block closure

DEVELOPMENT and SMALL FIX do not require a separate final documentation review or automatic tracking updates. Mention known documentary follow-up briefly when relevant, without launching a broader review. Complete explicitly requested documentation work within the task.

At BLOCK CLOSURE, update [the development log](docs/10_bitacora_de_desarrollo.md) with a short entry covering what was implemented, the relevant checks actually run and their outcome, significant incidents or deviations, pending work and an available commit reference. Link to the authoritative details instead of reproducing test reports. Expand only when a decision or incident needs explanation. Update other documents only when their content or status genuinely changes.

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

Reuse the existing frontend notification provider for transient operation results, including notifications shown while dialogs are open. Keep field validation, unresolved outcomes and messages needed to explain persistent restrictions in their original context; do not duplicate them as toasts.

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

Follow the selected operating mode and reuse valid context and verification results. Keep intermediate work focused; do not turn a small correction into a block closure. Do not turn an isolated failure into a broad audit or new defensive subsystem. Mention affected requirements, documentary follow-up or pending decisions only when useful for understanding the change.

If the request is underspecified and the missing detail could affect functional correctness, stop and ask for clarification or report the ambiguity instead of guessing.
