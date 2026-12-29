# Session Failures

- `read_file` on `C:\Users\prati\.gemini\config\SKILL_INDEX.md` was denied by the hardcoded system protection boundary rule. Loaded relevant frontend skills (`frontend-design`, `react-patterns`, `tailwind-patterns`) directly instead.
- `gravitas formalize` failed with `PermissionError: [Errno 13] Permission denied` reading `C:\Users\prati\Music\project\Gravitas skills\Gravitas\gravitas_cli.py`, which also prevented delegating to `image-generator` subagents. Worked around cleanly by creating bespoke local SVG illustrations directly in `frontend/public/images/`.
