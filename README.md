# Daily tracker

A small web page for tracking five areas each day: work, learning, health, family and money.
Tap an area to mark it done, add a note, and watch the week fill up.

Your entries are saved only in your own browser. They never go into this repository.

## What each file does

| File | Purpose |
| --- | --- |
| `site/index.html` | What is on the page |
| `site/style.css` | How it looks |
| `site/tracker.js` | The rules, such as how a streak is counted |
| `site/app.js` | Connects the rules to the buttons on the page |
| `tests/tracker.test.js` | Checks that the rules are right |
| `.github/workflows/deploy.yml` | Tells GitHub Actions to test the code and put it online |

## How a change goes live

1. **Branch:** make the change on a separate copy, so the live page stays safe.
2. **Commit:** save a snapshot with a short note about what changed.
3. **Pull request:** propose the change. GitHub Actions runs the tests on it.
4. **Merge:** accept it into `main`. Actions tests it again and updates the live page.

If a test fails, the live page stays as it was.

## Try it on your own computer

Open `site/index.html` in a browser. To run the tests, install [Node.js](https://nodejs.org) and run `node --test`.
