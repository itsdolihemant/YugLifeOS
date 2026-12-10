# YugLife OS

Personal operating system in the browser: dashboard, notes, tasks, finance, diary, health, learning, home, family, vault and a set of built-in tools.

Live: https://itsdolihemant.github.io/YugLifeOS/

- Runs fully in the browser. Data stays on the device (localStorage + IndexedDB), no server and no account.
- Keyless: no API keys are required for the assistant to work.
- Offline: `sw.js` caches the shell and the tools you use.
- Vault is deliberately separate from the assistant and is never sent to any API.
- No links out: every tool page lives inside this site.

Deployed to GitHub Pages by GitHub Actions from `site/yuglifeos/`.
