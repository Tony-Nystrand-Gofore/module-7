export type Logger = (message: string) => void;

type Category = 'Pop' | 'Science' | 'Sports' | 'Rock';

interface Player {
    readonly name: string;
    place: number;
    purse: number;
    inPenaltyBox: boolean;
}

const MIN_PLAYERS = 2;
const BOARD_SIZE = 12;
const DIE_SIDES = 6;
const COINS_TO_WIN = 6;
const QUESTIONS_PER_CATEGORY = 50;

/** Categories in board order: the pattern repeats every four places. */
const CATEGORIES: ReadonlyArray<Category> = ['Pop', 'Science', 'Sports', 'Rock'];

export class Game {

    private readonly players: Player[] = [];
    private readonly questions = new Map<Category, string[]>();
    private currentPlayerIndex = 0;
    private awaitingAnswer = false;

    constructor(private readonly log: Logger = message => console.log(message)) {
        for (const category of CATEGORIES) {
            this.questions.set(category, Array.from(
                {length: QUESTIONS_PER_CATEGORY},
                (_, i) => `${category} Question ${i}`
            ));
        }
    }

    public add(name: string): void {
        this.players.push({name, place: 0, purse: 0, inPenaltyBox: false});

        this.log(`${name} was added`);
        this.log(`They are player number ${this.players.length}`);
    }

    /**
     * Plays the current player's roll.
     *
     * Returns true if a question was asked and must now be answered. Returns
     * false if the player stays in the penalty box, in which case the turn has
     * already passed to the next player.
     */
    public roll(roll: number): boolean {
        if (this.players.length < MIN_PLAYERS) {
            throw new Error(`At least ${MIN_PLAYERS} players are needed to play`);
        }
        if (!Number.isInteger(roll) || roll < 1 || roll > DIE_SIDES) {
            throw new RangeError(`Roll must be a whole number from 1 to ${DIE_SIDES}, got ${roll}`);
        }

        const player = this.currentPlayer();
        this.log(`${player.name} is the current player`);
        this.log(`They have rolled a ${roll}`);

        if (player.inPenaltyBox) {
            if (roll % 2 === 0) {
                this.log(`${player.name} is not getting out of the penalty box`);
                this.nextPlayer();
                return false;
            }
            player.inPenaltyBox = false;
            this.log(`${player.name} is getting out of the penalty box`);
        }

        player.place = (player.place + roll) % BOARD_SIZE;
        this.log(`${player.name}'s new location is ${player.place}`);
        this.askQuestion(CATEGORIES[player.place % CATEGORIES.length]);
        return true;
    }

    /** Sends the current player to the penalty box and ends their turn. */
    public wrongAnswer(): void {
        this.takeAnswer();

        const player = this.currentPlayer();
        this.log('Question was incorrectly answered');
        this.log(`${player.name} was sent to the penalty box`);
        player.inPenaltyBox = true;

        this.nextPlayer();
    }

    /**
     * Gives the current player a coin and ends their turn.
     *
     * Returns true if that coin won them the game.
     */
    public wasCorrectlyAnswered(): boolean {
        this.takeAnswer();

        const player = this.currentPlayer();
        this.log('Answer was correct!!!!');
        player.purse += 1;
        this.log(`${player.name} now has ${player.purse} Gold Coins.`);

        this.nextPlayer();
        return player.purse >= COINS_TO_WIN;
    }

    private currentPlayer(): Player {
        return this.players[this.currentPlayerIndex];
    }

    private nextPlayer(): void {
        this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
    }

    private askQuestion(category: Category): void {
        this.log(`The category is ${category}`);

        // Asked questions go to the back of the queue, so a category never runs out.
        const queue = this.questions.get(category)!;
        const question = queue.shift()!;
        queue.push(question);
        this.log(question);

        this.awaitingAnswer = true;
    }

    private takeAnswer(): void {
        if (!this.awaitingAnswer) {
            throw new Error('There is no question to answer');
        }
        this.awaitingAnswer = false;
    }
}
