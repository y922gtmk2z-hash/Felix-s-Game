# Obviously Wrong

A daily quiz of trick questions about animals and nature. The obvious answer is the wrong one. Made by Felix.

- **Daily challenge:** 25 questions in 5 rounds, with 3 lives. Everyone gets the same questions each day.
- **Three difficulties:** Easy (30 seconds a question), Medium (20) and Hard (15).
- **Scoring:** 100 points, plus up to 50 for speed and up to 100 for a streak.
- **Play together:** 2 to 6 players pass one device round, each with their own difficulty and lives.
- **Past days:** catch up on any challenge you missed.

Scores are saved only in the player's own browser. There are no accounts, ads or tracking.

## Put it online

In the repository, go to **Settings > Pages**. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then **Save**. There is no build step.

## Run it on your computer

```
npm start    # then open http://localhost:8000
npm test
```

## Add questions

Edit `js/questions.js`. Each line is one question:

```js
["What do camels store in their humps?", "Fat", "Water", "Milk", "Sand"],
//  question                            answer  tempting wrong answer, then two more
```

Then run `npm test`. With 105 questions in each tier, no question repeats within 7 days on the same difficulty. Adding more makes that longer. Changing the bank also reshuffles which questions appear on which day, including past days.

## Files

| File | What it does |
| --- | --- |
| `js/questions.js` | The question bank |
| `js/game.js` | Rules: scoring, lives, choosing questions |
| `js/app.js` | Screens and input |
| `js/felix.js` | The drawing of Felix |
| `js/sound.js` | Sound effects, with an on/off button in the game |
| `style.css` | The look |

The Archivo font is used under the SIL Open Font License (`fonts/LICENSE`).
