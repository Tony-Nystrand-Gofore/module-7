import {expect} from 'chai';
import {describe, it} from 'mocha';
import * as fs from 'fs';
import {MASTER_FILE, playSeededGames} from './golden-master';

describe('GameRunner', () => {
    it('produces the same output as the golden master', () => {
        const master = fs.readFileSync(MASTER_FILE, 'utf8');
        expect(playSeededGames()).to.equal(master);
    });
});
