# Big rocks planner

A weekly planner and tracker, based on ideas from Stephen R. Covey's book *The 7 Habits of Highly Effective People*.
It is a personal project and is not connected to or endorsed by FranklinCovey.

**Live page:** https://kedy26.github.io/daily-tracker/

## How to use it

1. **Mission:** write what you want to be and contribute, and name up to seven roles you play.
2. **Week:** choose one or two big rocks for each role, give each a day, then fit small tasks around them.
3. **Priorities:** sort tasks by whether they are important or only urgent.
4. **Renew yourself:** each day, mark what you did for body, mind, heart and spirit.
5. **Review:** at the end of the week, see what you finished, score the habits and plan the next week.

Your plan is saved only in your own browser. It never goes into this repository.
Use "Save to a file" and "Open a file" on the Mission page to back it up or move it to another device.
Keep that file out of this repository, because the repository is public.

## What each file does

| File | Purpose |
| --- | --- |
| `site/index.html` | The frame of the page |
| `site/style.css` | How it looks |
| `site/planner.js` | The rules, such as which week a day belongs to |
| `site/app.js` | Draws the pages and connects the buttons to the rules |
| `tests/planner.test.js` | Checks that the rules are right |
| `.github/workflows/deploy.yml` | Tells GitHub Actions to test the code and put it online |

## How a change goes live

1. **Branch:** make the change on a separate copy, so the live page stays safe.
2. **Commit:** save a snapshot with a short note about what changed.
3. **Pull request:** propose the change. GitHub Actions runs the tests on it.
4. **Merge:** accept it into `main`. Actions tests it again and updates the live page.

If a test fails, the live page stays as it was.

## Try it on your own computer

Open `site/index.html` in a browser. To run the tests, install [Node.js](https://nodejs.org) and run `node --test`.
