# AI Workflow Rules

## Approach

Build this project incrementally using a spec-driven workflow. Context files define what to build, how to build it, and the current state of progress. Always implement against these specs — do not infer or invent behavior from scratch.

## Scoping Rules

- Work on one feature unit at a time
- Prefer small, verifiable increments over large speculative changes
- Do not combine unrelated system boundaries in a single implementation step

## When to Split Work

Split an implementation step if it combines:

- UI changes and background task changes
- Multiple unrelated rule categories
- Behavior not clearly defined in the context files

If a change cannot be verified end to end quickly, the scope is too broad — split it.

## Handling Missing Requirements

- Do not invent product behavior not defined in the context files
- If a requirement is ambiguous, resolve it in the relevant context file before implementing
- If a requirement is missing, add it as an open question in `progress-tracker.md` before continuing

## Protected Files

- `components/ui/*` — Generated UI library components (if applicable)
- Any third-party library internals

## AI Usage

AI should **only**:

1. Explain violations — describe what the rule says vs what the DOM shows
2. Generate fix prompts — write prompts that another AI agent can action
3. Suggest improvements — recommend rule adjustments or coverage gaps
4. Generate code patches — produce the actual code change to fix the violation

AI must **never**:

- Determine or author design standards — rules are authored by humans
- Be treated as a source of truth for design decisions

## Source of Truth

The **design profile (rules)** is the authoritative source of truth:

- Typography rules
- Spacing rules
- Padding rules
- Radius rules
- Color rules
- Component-specific rules

Never hardcode these values anywhere. Rules are loaded from `src/rules/` at scan time.

## Documentation Rules

Update the relevant file whenever implementation changes:

| Change | File to Update |
|--------|---------------|
| Architecture, boundaries, or storage model | `context/architecture.md` |
| UI rules, colors, or tokens | `context/ui-context.md` |
| Progress, completed work, open questions | `context/progress-tracker.md` |
| Roadmap or phase plan | `context/plan.md` |
| New feature starts | Create spec in `context/features/` |

## Before Moving to the Next Unit

1. The current unit works end to end within its defined scope
2. No invariant defined in `architecture.md` was violated
3. `progress-tracker.md` reflects the completed work
4. `npm run build` (or equivalent) passes

## Workflow

### When starting a new feature

1. Create a feature spec in `context/features/` using the template
2. Update `progress-tracker.md` with the new goal
3. Implement against the spec
4. Update `progress-tracker.md` when done

### When the user provides new context

1. Read and incorporate into the relevant context file
2. Update `progress-tracker.md` if the phase or goal changes
3. Continue with the current implementation
