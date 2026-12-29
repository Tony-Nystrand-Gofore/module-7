import * as fs from 'fs';
import * as path from 'path';
import {GameRunner} from '../src/game-runner';

export const MASTER_FILE = path.join(__dirname, '..', 'master.txt');

const GAMES = 10;

function seededRandom(seed: number): () => number {
    return () => {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
    };
}

/** Plays a fixed set of seeded games and returns everything they print. */
export function playSeededGames(): string {
    const lines: string[] = [];
    for (let seed = 0; seed < GAMES; seed++) {
        GameRunner.runProgram(seededRandom(seed), line => lines.push(line));
    }
    return lines.join('\n') + '\n';
}

// Run with `npm run generate-master`, then review the diff of master.txt.
if (require.main === module) {
    fs.writeFileSync(MASTER_FILE, playSeededGames());
}
