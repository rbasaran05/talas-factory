import assert from 'node:assert/strict';
import test from 'node:test';
import {canVisit,opensModuleTab,visibleGroups,workspaceHref,readWorkspaceDestination} from '../lib/navigation.ts';
import {roleRights} from '../lib/access.ts';
import {simpleGroups} from '../lib/simple-mode.ts';

const access=(role='admin',authMode='password')=>({ownerId:'test',isOwner:role==='admin',authMode,member:{id:'test',subject:'test',name:'Test',role,enabled:true,rights:roleRights(role),revision:1}});
test('Teklif & Sipariş, Planlama, Finans, Raporlar and BilgiHane open a tab on entry only',()=>{
 for(const groups of [visibleGroups(access()),simpleGroups(access())]){
  for(const v of ['batch','quotes','capacity','ciro','reports','tools'])assert.equal(opensModuleTab(groups,'dashboard',v),true,v);
  for(const [from,to] of [['batch','quotes'],['quotes','orders'],['capacity','machines'],['reports','order-flow'],['tools','materials']])assert.equal(opensModuleTab(groups,from,to),false,`${from} ${to}`);
  assert.equal(opensModuleTab(groups,'quotes','capacity'),true);
  assert.equal(opensModuleTab(groups,'orders','ciro'),true);
  assert.equal(opensModuleTab(groups,'reports','dashboard'),false);
 }
});
test('new tab destinations preserve record references and legacy report links',()=>{
 const url=new URL(workspaceHref('quotes',{id:'0004&2',kind:'work-order'}),'https://test.invalid');
 assert.deepEqual(readWorkspaceDestination(url.search,url.hash),{view:'quotes',target:{id:'0004&2',kind:'work-order'}});
 assert.equal(workspaceHref('ciro',{id:'0004&2'}),'/ciro?order=0004%262');
 assert.equal(readWorkspaceDestination('','#raporlar').view,'reports');
 assert.equal(readWorkspaceDestination('?view=unlisted','').view,'dashboard');
 assert.equal(readWorkspaceDestination('?view=reports&record=123','').target,undefined);
});
test('finance links respect accounting rights and never use test visitor access',()=>{
 assert.equal(canVisit(access('accounting'),'ciro'),true);
 assert.equal(canVisit(access('sales'),'ciro'),false);
 assert.equal(canVisit(access('admin','temporary'),'ciro'),false);
 assert.equal(visibleGroups(access('sales')).some(g=>g.id==='finance'),false);
});
