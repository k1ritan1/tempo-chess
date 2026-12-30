import assert from 'node:assert/strict';
import {assessment,weightedMoves,accuracyText} from '../js/accuracy.js';

const marks=[0,-60,-120,-180].map(score=>assessment(0,score,12));
assert.deepEqual(marks.map(m=>m[2]),[0,1,2,3]);
assert.equal(assessment(0,30,12)[1],100);
assert.equal(assessment(100000,100000,12)[2],0);
assert.equal(assessment(0,-100000,12)[2],3);
const rows=weightedMoves(marks,12);
assert.equal(accuracyText(rows.slice(0,1)),'100.0%');
assert.equal(accuracyText(weightedMoves(marks,10).filter(Boolean)),'—');
assert.ok(parseFloat(accuracyText(rows))<100);
assert.deepEqual(weightedMoves([null,...marks],12).slice(1),rows);
