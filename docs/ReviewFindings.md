# Code Review Findings: `app/`

**Date:** 2026-12-29

**Scope:** `src/game.ts`, `src/game-runner.ts`, `tests/game-runner.test.ts`, `package.json`, `master.txt`, `test-run.txt`

**Method:** Read all source, then ran the code, the tests and `npm audit` on a copy of `app/` (Node 24, Windows). Findings marked *Reproduced* were observed at runtime.

## Summary

The game does not work correctly: the first player can never win, and a player sent to the penalty box never leaves it. The only test does not catch either bug, because it compares output with a recording made from the buggy code.

| ID | Severity | Finding | Location |
|----|----------|---------|----------|
| 1 | Critical | Player state is stored at the wrong index, so the first player can never win | `src/game.ts:29-33` |
| 2 | High | Players never leave the penalty box | `src/game.ts:49-61`, `127-146` |
| 3 | High | The golden master records the bugs as expected output | `master.txt`, `tests/game-runner.test.ts:32-37` |
| 4 | High | The test fails on Windows checkouts because of line endings | `tests/game-runner.test.ts:33-36` |
| 5 | Medium | A player can answer when no question was asked | `src/game-runner.ts:184-190`, `src/game.ts:116` |
| 6 | Medium | Importing the runner starts a game | `src/game-runner.ts:29` |
| 7 | Medium | Questions run out and `undefined` is printed | `src/game.ts:79-88` |
| 8 | Medium | Player count and roll values are not validated | `src/game.ts:29`, `45` |
| 9 | Medium | Outdated toolchain and vulnerable dev dependencies | `package.json` |
| 10 | Low | `didPlayerWin()` returns the opposite of its name | `src/game.ts:112-114` |
| 11 | Low | Typo in output: "corrent" | `src/game.ts:151` |
| 12 | Low | Duplicated logic and magic numbers | `src/game.ts` |
| 13 | Low | Test helper is fragile | `tests/game-runner.test.ts:13-37` |
| 14 | Low | Project housekeeping | `package.json`, `test-run.txt` |

## Critical

### 1. Player state is stored at the wrong index

`add()` pushes the name first and then uses the new length as the index:

```ts
this.players.push(name);
this.places[this.howManyPlayers()] = 0;   // index 1 for the first player
```

State for player 0 is never initialised, and there is an unused extra entry at the end of each array.

**Impact (*Reproduced*):** The first player's position and purse become `NaN`. Their category is always Rock, and `NaN == 6` is never true, so they cannot win. In the 10 recorded games Pat wins 9, Sue wins 1 and Chet wins none. In a one-player game, 1,000 correct answers did not produce a win, so a loop like the one in `GameRunner` would never end.

**Fix:** Push the initial values, as with `players`. Better, keep one `Player` object per player (`name`, `place`, `purse`, `inPenaltyBox`) so the arrays cannot get out of step.

## High

### 2. Players never leave the penalty box

`inPenaltyBox` is set to `true` in `wrongAnswer()` and never set back to `false`. An odd roll prints "is getting out of the penalty box" but only sets `isGettingOutOfPenaltyBox`, which applies to that turn.

**Impact (*Reproduced*):** After getting out and answering correctly, the player is still in the box. Their next even roll prints "is not getting out of the penalty box" and they lose the turn.

**Fix:** Clear `inPenaltyBox` for the player when they roll an odd number. A wrong answer on that turn should send them back. This assumes that "getting out" is meant to be permanent, as the message says.

### 3. The golden master records the bugs as expected output

`master.txt` was generated from the current code. It contains 113 lines with `NaN`, for example `Chet now has NaN Gold Coins.`

**Impact:** The test only shows that behaviour has not changed. It passes with findings 1, 2 and 5 present and **will fail when they are fixed**. Coverage is 100% with these bugs in place, so coverage says little about correctness here.

**Fix:** Add unit tests that state the rules directly (movement, wrap-around, categories, coins, penalty box, turn order, winning). Fix the bugs, then regenerate `master.txt` and review its diff.

### 4. The test fails on Windows checkouts

The test writes `\n`, but with `core.autocrlf=true` Git checks out `master.txt` with `\r\n`. The repository has no `.gitattributes`.

**Impact (*Reproduced*):** `npm test` fails on a clean Windows checkout. It passes with the same code once `master.txt` is converted to LF.

**Fix:** Add a `.gitattributes` with `app/master.txt text eol=lf`, and check the file out again. Normalising line endings in the test also works.

## Medium

### 5. A player can answer when no question was asked

When a player stays in the penalty box, `roll()` asks no question, but the runner still simulates an answer. `wasCorrectlyAnswered()` handles this case silently. `wrongAnswer()` does not.

**Impact:** The output says "Question was incorrectly answered" with no question asked. This happens in 4 of the 28 such turns in `master.txt`.

**Fix:** Have `roll()` report whether a question was asked, and skip the answer step if not. The turn must still pass to the next player.

### 6. Importing the runner starts a game

`GameRunner.main()` is called at module level.

**Impact:** Importing `GameRunner` in a test plays an extra, unseeded game and prints it to the console.

**Fix:** Guard the call with `if (require.main === module)`, or move it to a separate entry file.

### 7. Questions run out

Each category has 50 questions, removed with `shift()` and never refilled.

**Impact (*Reproduced*):** The 51st question in a category prints `undefined`. This is unlikely in a normal game but possible in a long one.

**Fix:** Reuse questions, for example by moving each asked question to the back of the queue, or generate them on demand.

### 8. Player count and roll values are not validated

**Impact (*Reproduced*):**

- With no players, `roll()` prints "undefined is the current player".
- `roll(25)` moves a player to 13, off the 12-place board, because 12 is subtracted only once.
- `roll(-3)` gives position -3, and `roll(1.5)` gives position 1.5. Both fall through to Rock.

`GameRunner` only produces rolls of 1 to 6, so this affects other callers of the public API.

**Fix:** Reject rolls that are not whole numbers from 1 to 6, and reject play without enough players. The minimum player count is a rule to decide.

### 9. Outdated toolchain and vulnerable dev dependencies

- TypeScript 2.9 (2018) cannot parse the installed `@types/node` 17. Running `tsc` with those types gives syntax errors in the type files.
- There is no `tsconfig.json`, so strict type checking is off.
- `@types/mocha` and `@types/chai` are missing, so the test APIs are untyped.
- `npm audit` reports 7 vulnerable packages: 1 critical (`cross-spawn`) and 6 moderate. All come in through the test tools `mocha` and `nyc`, not the game code.

**Fix:** Upgrade TypeScript and `ts-node` together, add a `tsconfig.json` with `"strict": true`, and add the missing types. Run `npm audit fix` for the packages it can update. Do not use `--force` without checking: it proposes a breaking change to `mocha` 11.4.0.

## Low

### 10. `didPlayerWin()` returns the opposite of its name

It returns `true` when the player has **not** won. Callers depend on this, and store the result in a variable called `winner`. The behaviour is currently correct but easy to break. Return `purse >= 6`, and update the callers and the runner's loop together.

### 11. Typo in output

"Answer was corrent!!!!" should be "Answer was correct!!!!", as on line 130. Fixing it changes the golden master.

### 12. Duplicated logic and magic numbers

- Moving a player is written twice in `roll()`, advancing the turn four times, and awarding a coin twice. Extract one method for each.
- `currentCategory()` has nine `if` statements that amount to `place % 4`. Its default of Rock hides invalid positions, including the `NaN` from finding 1.
- 6 (coins to win), 12 (board size) and 50 (questions) should be named constants.
- Use `===`, and `const` instead of `var`. `var winner` is declared twice in one function.
- `add()` and `wrongAnswer()` always return `true`. For `add()` this has no use. For `wrongAnswer()` it means "continue", which is not obvious.
- Game rules and `console.log` calls are mixed, which makes the class hard to test. Consider passing in a logger.

### 13. Test helper is fragile

- `console.log` is not restored if a game throws. Use `try`/`finally`.
- `expect(master).to.be.equal(output)` has actual and expected swapped, so the failure diff is reversed.
- File paths depend on the current directory, so the test only works when run from `app/`.
- Each line is written with a separate `appendFileSync`. Collecting output in memory would be simpler and faster.
- The code that generates the golden master is commented out. Make it a separate script.

### 14. Project housekeeping

- `test-run.txt` is generated by the test but committed. Remove it from Git and ignore it.
- `sinon` is not used.
- `typescript` is listed in `dependencies` but belongs in `devDependencies`.
- `package.json` declares GPL-3.0, while the repository's `LICENSE` file has different terms. Confirm which applies.

## Suggested fix order

1. Fix line endings (4) so the test gives a reliable result on every machine.
2. Stop the game running on import (6), then write unit tests for the intended rules. Those covering findings 1, 2 and 5 should fail at first.
3. Fix the game logic (1, 2, 5), then 7 and 8.
4. Fix the typo (11), regenerate `master.txt` and review the diff.
5. Refactor (10, 12, 13) with the tests passing.
6. Update tooling and housekeeping (9, 14) separately.
