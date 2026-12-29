import {expect} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import {Game} from '../src/game';

describe('Game', () => {
    let output: string[];
    let game: Game;

    /** Runs an action and returns only the lines it printed. */
    function linesFrom(action: () => void): string[] {
        const start = output.length;
        action();
        return output.slice(start);
    }

    function rollCorrect(roll: number): boolean {
        game.roll(roll);
        return game.wasCorrectlyAnswered();
    }

    function rollWrong(roll: number): void {
        game.roll(roll);
        game.wrongAnswer();
    }

    beforeEach(() => {
        output = [];
        game = new Game(line => output.push(line));
        game.add('Ann');
        game.add('Bob');
    });

    it('announces each added player with their number', () => {
        expect(output).to.deep.equal([
            'Ann was added', 'They are player number 1',
            'Bob was added', 'They are player number 2'
        ]);
    });

    describe('moving', () => {
        it('moves the first player from place 0 by the number rolled', () => {
            expect(linesFrom(() => game.roll(3))).to.deep.equal([
                'Ann is the current player',
                'They have rolled a 3',
                "Ann's new location is 3",
                'The category is Rock',
                'Rock Question 0'
            ]);
        });

        it('has the right category on all 12 places and wraps around to 0', () => {
            const locations: string[] = [];
            const categories: string[] = [];
            for (let i = 0; i < 12; i++) {
                // Both players answer wrongly every time, so nobody wins first.
                // Rolling 1 is odd, so they always get out of the penalty box.
                const lines = linesFrom(() => game.roll(1));
                locations.push(lines.filter(l => l.includes('new location'))[0]);
                categories.push(lines.filter(l => l.includes('category'))[0]);
                game.wrongAnswer();
                rollWrong(1);
            }

            const places = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0];
            const names = ['Pop', 'Science', 'Sports', 'Rock'];
            expect(locations).to.deep.equal(places.map(p => `Ann's new location is ${p}`));
            expect(categories).to.deep.equal(places.map(p => `The category is ${names[p % 4]}`));
        });
    });

    describe('turns', () => {
        it('passes to the next player after any answer, and back to the first', () => {
            rollCorrect(1);
            expect(linesFrom(() => game.roll(1))[0]).to.equal('Bob is the current player');
            game.wrongAnswer();
            expect(linesFrom(() => game.roll(1))[0]).to.equal('Ann is the current player');
        });
    });

    describe('winning', () => {
        it('lets the first player win with their sixth coin, and not before', () => {
            for (let coins = 1; coins <= 5; coins++) {
                expect(rollCorrect(1), `Ann with ${coins} coins`).to.equal(false);
                rollWrong(1);
            }
            expect(rollCorrect(1)).to.equal(true);
            expect(output[output.length - 1]).to.equal('Ann now has 6 Gold Coins.');
        });

        it('lets a later player win, counting coins per player', () => {
            for (let coins = 1; coins <= 5; coins++) {
                rollWrong(1);
                expect(rollCorrect(1), `Bob with ${coins} coins`).to.equal(false);
            }
            rollWrong(1);
            expect(rollCorrect(1)).to.equal(true);
        });

        it('gives no coin for a wrong answer', () => {
            rollWrong(1);
            rollWrong(1);
            rollCorrect(1);
            expect(output[output.length - 1]).to.equal('Ann now has 1 Gold Coins.');
        });
    });

    describe('penalty box', () => {
        beforeEach(() => {
            rollWrong(1); // Ann goes to the penalty box from place 1
            rollCorrect(1); // Bob
        });

        it('keeps the player in on an even roll, asks nothing and passes the turn', () => {
            let asked = true;
            const lines = linesFrom(() => { asked = game.roll(2); });

            expect(asked).to.equal(false);
            expect(lines).to.deep.equal([
                'Ann is the current player',
                'They have rolled a 2',
                'Ann is not getting out of the penalty box'
            ]);
            expect(linesFrom(() => game.roll(1))[0]).to.equal('Bob is the current player');
        });

        it('lets the player out on an odd roll, moves them and asks a question', () => {
            let asked = false;
            const lines = linesFrom(() => { asked = game.roll(3); });

            expect(asked).to.equal(true);
            expect(lines).to.include('Ann is getting out of the penalty box');
            expect(lines).to.include("Ann's new location is 4");
        });

        it('leaves the player out for later turns', () => {
            rollCorrect(1); // Ann gets out
            rollCorrect(1); // Bob

            const lines = linesFrom(() => game.roll(2));
            expect(lines).to.include("Ann's new location is 4");
            expect(lines.join('\n')).not.to.include('penalty box');
        });

        it('sends the player back if they get out but answer wrongly', () => {
            rollWrong(1); // Ann gets out, then goes back in
            rollCorrect(1); // Bob
            expect(game.roll(2)).to.equal(false);
        });
    });

    describe('questions', () => {
        it('starts again from the first question after all 50 have been asked', () => {
            const popQuestions = () => output.filter(line => line.startsWith('Pop Question'));
            while (popQuestions().length < 51) {
                rollWrong(1);
            }

            const all50 = Array.from({length: 50}, (_, i) => `Pop Question ${i}`);
            expect(popQuestions()).to.deep.equal([...all50, 'Pop Question 0']);
        });
    });

    describe('invalid use', () => {
        for (const roll of [0, -3, 7, 25, 1.5, NaN]) {
            it(`rejects a roll of ${roll}`, () => {
                expect(() => game.roll(roll)).to.throw(RangeError);
            });
        }

        for (const names of [[], ['Ann']]) {
            it(`does not start with ${names.length} players`, () => {
                const small = new Game(() => undefined);
                names.forEach(name => small.add(name));
                expect(() => small.roll(1)).to.throw('At least 2 players');
            });
        }

        it('rejects an answer when no question was asked', () => {
            expect(() => game.wrongAnswer()).to.throw('no question');
            expect(() => game.wasCorrectlyAnswered()).to.throw('no question');
        });

        it('rejects a second answer to the same question', () => {
            rollCorrect(1);
            expect(() => game.wasCorrectlyAnswered()).to.throw('no question');
        });
    });
});
