# Codex Workflow

1. The lead Codex agent checks the branch, base commit, working tree, latest relevant handoff, and requirements. Define scope and acceptance criteria using file paths and user scenarios.
2. Assign application code to a feature implementation agent and tests to a test authoring agent. Run independent assignments in parallel when their interfaces are agreed and their edit scopes are separate. Coordinate edits to shared files.
3. Integrate the changes and give a test execution agent the commands and scenarios to run. Assign a separate review agent the integrated diff and verification results. See the [verification guide](testing-and-review.md).
4. Integrate fixes or record why findings remain open, then rerun affected checks. Identify the files that belong to the task before staging.
5. Copy the [handoff template](../handoff/TEMPLATE.md) to `agent/handoff/YYYY-MM-DD-task-name.md`. Record the base commit, changed paths, verification results, and commands needed to resume. Record documentation tasks as well.
6. Stage the deliverables and handoff together. Check the staged paths and run `git diff --cached --check`. The lead agent creates the commit. Apply the requested scope to push, pull request, and merge operations.

## Resume in Another Environment

- Compare the checked-out branch and HEAD with the handoff. To find the commit that contains the handoff, run `git log -1 -- agent/handoff/<file-name>`.
- Recreate the environment using the setup and verification commands in the latest handoff. Resume from its first pending task. A local branch must be shared from the original environment before it can be fetched elsewhere.
- Use repository-relative paths and record runtime versions, environment variable names, and reproduction conditions. Omit actual environment variable values and private note data.

## Meta-Style Commits

Use an imperative English subject. After a blank line, describe the change and its rationale in `Summary:` and record verification results in `Test Plan:`. Explain why any applicable check was skipped.

```text
Add React migration workflow

Summary:
Define the React migration scope and assign responsibilities across agents.
Record the steps needed to resume each completed task.

Test Plan:
- git diff --cached --check passed.
- Verified the relative Markdown links.
```
