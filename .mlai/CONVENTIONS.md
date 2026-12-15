# Conventions

## Guards (added after a mistake repeated)
- Before calling UI work done, render it in the browser at 390px and 1280px and check overflow, clipped text, overlap and contrast.
- Before finishing, stop the servers and background commands you started; long-lived work goes in a job or the preview.

## Team structure
- The six roles are `planner`, `frontend`, `data`, `reviewer`, `release`, `auditor`; their files are `.mlai/team/agents/<id>.md` and `manifest.json` is the single source for path ownership.
- Security and QA are specialisms (`.mlai/team/specialisms/`), not roles; they are loaded by the auditor.
- Exactly one role owns each writable path. `.mlai/audits/` belongs to the auditor alone; the reviewer writes nothing; the release role starts only after auditor and reviewer sign off.
- Role ids and names must stay identical across `AGENTS.md`, `manifest.json` and the role files.

## Tooling limits
- The agent cannot delete or move files under `.mlai/team/`: the harness refuses it in every mode. Retired role files are rewritten as `# Retired` pointers and the owner runs the `rm` line.
- Report a test, build or fix as passing only after running it in the same task; quote the command and its result, and write "Not verified:" otherwise.
- Fix overflow, clipped text, overlap and low contrast that the browser check reports before calling UI work done.
