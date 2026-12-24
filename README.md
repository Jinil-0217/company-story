# Company story

Turns a company's filings (JSON) into a one-minute story. Built with Angular.

## Start it on your laptop

You need Node 22 (22.12 or newer) from nodejs.org, and Git.
Unzip the folder, open a terminal inside `story`, then run:

```bash
node -v          # should print v22.something
npm install      # downloads Angular, takes a few minutes
npm test         # 15 tests should pass
npm start        # open http://localhost:4200
```

Press Ctrl+C to stop.

## Deploy to GitHub Pages

1. On github.com, create a **public** repository named `company-story`. Leave it empty (no README).
2. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. In the `story` folder, run these, replacing `YOUR-USERNAME`:

```bash
git init
git add .
git commit -m "Company story V1"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/company-story.git
git push -u origin main
```

4. Open the **Actions** tab and wait for the green tick.
5. Your live link is `https://YOUR-USERNAME.github.io/company-story/`. Open it in a private window and on your phone.

After any change:

```bash
git add .
git commit -m "Describe the change"
git push
```

## If something fails

- `ng: command not found`: run `npm install` first, inside the `story` folder.
- The Actions run is red: open it, click the failed step and copy the error.
- The page is blank or shows 404: check step 2, then run the workflow again.

## Where things are

| File | What it does |
|---|---|
| `src/app/clean-filings.ts` | Reads, cleans and checks the data |
| `src/app/app.ts` | Loads the file and connects the parts |
| `src/app/story.ts` | Rules for the health answers and chapters |
| `src/app/replay.ts` | Opening screen: play or tap through the years |
| `src/app/health.ts` | Four quick answers |
| `src/app/insights.ts` | ₹100 picture and filing record |
| `src/app/tour.ts` | Guided walk-through with captions and voice |
| `src/poster.css` | The poster design, on top of `styles.css` |
| `src/app/theme-toggle.ts` | Dark mode |
| `src/app/ripple.ts` | Button press effect |
| `src/app/actions.ts` | What to ask next, and copy summary |
| `src/app/count-up.ts` | Counting numbers |
| `src/app/story-view.ts` | Chapters you scroll through |
| `src/app/chart.ts` | Hand-built SVG chart |
| `src/app/data-checks.ts` | Problems found, and filed vs cleaned numbers |

## Choices we made

- FY 2023-24 is filed in lakhs but read as crores. This is an assumption and the page says so.
- Missing years are left as gaps. Nothing is estimated.
- No AI runs inside the page. Every sentence comes from fixed rules.
