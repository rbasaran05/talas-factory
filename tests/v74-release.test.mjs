import assert from 'node:assert/strict';
import test from 'node:test';
import {APP_VERSION} from '../lib/app-version.ts';
import {inferPhysicalMachineClass} from '../lib/physical-machines.ts';

test('TALAŞ release version is v7.4.1.1', () => assert.equal(APP_VERSION, 'v7.4.1.1'));
test('USB v7.4 infers named machines without rejecting custom names', () => {
 assert.equal(inferPhysicalMachineClass('Mazak Torna 01'), 'turn');
 assert.equal(inferPhysicalMachineClass('5 eksen freze 02'), 'five');
 assert.equal(inferPhysicalMachineClass('Tel Erozyon 01'), 'wire');
 assert.equal(inferPhysicalMachineClass('Atölye Tezgâhı 01'), 'custom');
});
