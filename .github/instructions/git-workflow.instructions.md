---
description: Use the Conventional Commit style reflected in this project's history.
---

# Git Workflow

Recent project history uses Conventional Commit subjects. Use the format:

```text
<type>(<scope>): <imperative subject>
```

Examples:

```text
feat(offers): track application status history
fix(cv): preserve the master profile
test(logger): cover invalid log levels
```

- Keep the subject concise, imperative, and without a trailing period.
- Use one logical change per commit.
- Do not stage or commit changes on the user's behalf unless asked.
- Never commit secrets, credentials, or local environment values.
- Do not assume a branch naming policy, commit hook, release workflow, or versioning process that is
  not present in the repository.
