# YugTools

A collection of free web tools by Yug. Fast, private, and they run in your browser with no sign-up.

Home: https://itsdolihemant.github.io/YugTools/

## Tools

### 1. Yug Finance Manager 2.0

A free personal and household finance manager: expense tracker, budget planner, savings goals, lend and borrow ledger, recurring payments, inventory, and reports. All data stays on your device (LocalStorage). No sign-up and no server.

- Live app: https://itsdolihemant.github.io/YugTools/yug-finance-manager/
- Source: [yug-finance-manager](yug-finance-manager/)

### 2. WorkTime Pro

An overtime and attendance tracker. Single static page, no build step.

- Live app: https://itsdolihemant.github.io/YugTools/worktime-pro/
- Source: [site/worktime-pro](site/worktime-pro/)

More tools will be added here over time.

Keywords: free web tools, finance manager, expense tracker, budget planner, personal finance app, household budget, savings goals, offline web app, overtime tracker, attendance tracker, India, rupee.

## How it is organised

- `site/index.html`: the landing page listing all tools.
- One folder per tool (for example `yug-finance-manager/`), each published at `/YugTools/<tool-name>/`. Static tools live under `site/<tool-name>/` (for example `site/worktime-pro/`).
- Every push to `main` builds the tools and publishes everything to GitHub Pages (see `.github/workflows/deploy.yml`).
