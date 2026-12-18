import test from 'node:test';
import assert from 'node:assert/strict';
import {parse,matches} from '../../site/whats-on/search.js';
import {organisersFor} from '../../site/whats-on/organisers.js';
import {searchDirectory} from '../../navigator/retrieve.mjs';
import {localIntent,normaliseIntent} from '../../navigator/shared.mjs';

test('Meetup.com filters on the source and combines with price and area',()=>{
  const query=parse('free Meetup.com in Camden','2026-12-18',()=>['camden']);
  const walk={area:'camden',price:0,text:'walk',url:'https://www.meetup.com/example/events/1/'};
  assert.ok(matches(walk,query));
  assert.ok(matches({...walk,url:'https://meetup.com/example/'},query));
  for(const change of [{area:'brent'},{price:undefined},{price:5},{url:'https://meetup.com.example.org/'},{url:'https://example.org/meetup.com/',text:'meetup.com'}]){
    assert.ok(!matches({...walk,...change},query));
  }
  const broad=parse('meetup','2026-12-18',()=>[]);
  assert.ok(matches(walk,broad));
  assert.ok(matches({text:'a local meetup',url:'https://example.org'},broad));
});

test('Antidote activities are also available from the London Friend filter',()=>{
  const brands=organisersFor({org:'Antidote at London Friend'});
  assert.deepEqual(brands,['Antidote','London Friend']);
  assert.ok(matches({brands,brand:brands[0]},{organisations:['London Friend']}));
  assert.deepEqual(organisersFor({org:'A book group',venue:'London Friend'}),['A book group']);
});

test('a regional listing is visible across the directory but respects borough eligibility',()=>{
  const catalog={resources:[{id:'example',name:'SASH',directoryId:'wider-support',servesAreas:['westminster','kensington-chelsea','hammersmith-fulham']}]};
  const results=area=>searchDirectory(catalog,localIntent('SASH'),{area},'SASH').count;
  for(const area of ['all','westminster','kensington-chelsea','hammersmith-fulham'])assert.equal(results(area),1);
  for(const area of ['brent','milton-keynes'])assert.equal(results(area),0);
});

test('exact service names survive a generic remote interpretation',()=>{
  for(const name of ['SASH','London Friend','Antidote','Atypiqueers']){
    const intent=normaliseIntent({needs:['meet'],keywords:[]},name);
    assert.deepEqual(intent.keywords,[name.toLowerCase()]);
    assert.deepEqual(intent.needs,[]);
    assert.equal(intent.specific,true);
  }
});

test('searching for London Friend finds its services ahead of unrelated friendship groups',()=>{
  const catalog={resources:[
    {id:'friends',name:'London friendship group',sourceOwner:'Local club'},
    {id:'antidote',name:'Antidote at London Friend',sourceOwner:'London Friend'},
    {id:'wider-london-friend-groups',name:'London Friend — social and support groups',sourceOwner:'London Friend'}
  ]};
  const result=searchDirectory(catalog,localIntent('London Friend'),{},'London Friend');
  assert.deepEqual(result.top.map(m=>m.id),['wider-london-friend-groups','antidote']);
});
