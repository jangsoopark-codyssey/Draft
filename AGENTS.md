# Draft Phase 2

- Migrate Draft from Vanilla JavaScript to a React SPA while preserving existing features and note data.
- At the start of each task, check the branch and working tree, then read the latest relevant record in `agent/handoff/`.
- Read the guides relevant to the task.

| Task | Guide |
| --- | --- |
| Mission requirements, React design, implementation order | [React migration](agent/guides/react-migration.md) |
| Subagent delegation, handoffs, commits | [Workflow](agent/guides/workflow.md) |
| Test authoring, execution, review | [Verification](agent/guides/testing-and-review.md) |

- The lead Codex agent delegates feature implementation, test authoring, test execution, and review to subagents and integrates their results.
- After each task, write a handoff using the [template](agent/handoff/TEMPLATE.md) and commit it with the work using Meta-style commit messages.
