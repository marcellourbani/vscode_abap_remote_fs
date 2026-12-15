---
"vscode-abap-remote-fs": patch
---

Add spreadsheet review uploads to Repository Usage Analysis. XLSX/CSV inventory exports now begin with Selected: enter X to mark an Unclear object Used, or clear to explicitly set it Unclear. Already Used rows are labelled for reference; blank and informational cells leave current decisions unchanged.

Persist manual decisions separately from usage evidence and respect them during dependency recalculation. Retain original observations and relationship caches, invalidate stale calculation checkpoints after changes, and prompt users to rerun Dependencies. Validate uploads atomically against the analysis and repository keys, and preserve CSV observation dates and job-date evidence without timezone shifts.
