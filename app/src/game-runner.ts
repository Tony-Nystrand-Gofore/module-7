import {Game, Logger} from './game';

export class GameRunner {
    public static main(): void {
        this.runProgram();
    }

    public static runProgram(random: () => number = Math.random, log?: Logger): void {
        const game = new Game(log);
        game.add('Chet');
        game.add('Pat');
        game.add('Sue');

        let hasWinner = false;
        while (!hasWinner) {
            const questionAsked = game.roll(Math.floor(random() * 6) + 1);
            if (!questionAsked) {
                continue;
            }

            if (Math.floor(random() * 10) === 7) {
                game.wrongAnswer();
            } else {
                hasWinner = game.wasCorrectlyAnswered();
            }
        }
    }
}

if (require.main === module) {
    GameRunner.main();
}
