import assert from 'node:assert/strict';
import test from 'node:test';
import {chartPercent} from '../lib/chart-motion.ts';
import {defaultPerformancePeriod,performancePeriod} from '../lib/performance-dashboard.ts';
test('graph bars preserve proportions, suppress invalid values and never overflow',()=>{
 assert.equal(chartPercent(8,32),25);
 assert.equal(chartPercent(32,32),100);
 assert.equal(chartPercent(64,32),100);
 for(const [v,max] of [[-2,5],[NaN,5],[3,0],[3,Infinity]])assert.equal(chartPercent(v,max),0);
});
test('quick dates include today in the İstanbul reporting timezone',()=>{
 const now=new Date('2026-12-07T22:00:00Z');
 const days30=performancePeriod(30,now);
 assert.deepEqual(days30,{from:'2026-11-09',to:'2026-12-08'});
 assert.deepEqual(defaultPerformancePeriod(now),performancePeriod(90,now));
});
