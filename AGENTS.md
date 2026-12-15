# Repository Completion Preference

- When the user asks to finish, submit, or conclude repository work, run the relevant checks, commit the complete intended change set, and push the complete branch to its configured GitHub remote unless the user explicitly requests local-only work.
- Do not stop after a local commit or present an unpushed commit as a completed handoff. If pushing is blocked, clearly report the blocker and leave all commits intact.
- Never force-push or discard remote commits to make the local branch appear synchronized; preserve and integrate both local and remote work before pushing.
