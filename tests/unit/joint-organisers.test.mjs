import test from 'node:test';
import assert from 'node:assert/strict';
import {organiserFor,organisersFor} from '../../site/whats-on/organisers.js';
import {organisationGroups} from '../../site/whats-on/picker.js';
import {matches} from '../../site/whats-on/search.js';

test('Northwood Hills coffee morning counts for both hosts and appears only once per date',()=>{
  const event={id:'hillingdon-council-519',org:'Mind in Hillingdon and Hillingdon Libraries',area:'hillingdon',date:'2027-02-04'};
  const joint={...event,brand:organiserFor(event),brands:organisersFor(event)};
  assert.equal(joint.brand,'Mind');
  assert.deepEqual(joint.brands,['Mind','Hillingdon Libraries']);
  const rows=[joint,{...joint,date:'2027-02-11'}];
  const groups=organisationGroups(rows,rows);
  for(const name of joint.brands){
    assert.deepEqual([...groups.get(name).ids],[joint.id]);
    assert.ok(matches(joint,{organisations:[name]}));
  }
  assert.equal(rows.filter(e=>matches(e,{organisations:joint.brands,date:joint.date})).length,1);
  assert.ok(!matches(joint,{organisations:joint.brands,area:'brent'}));
  assert.ok(!matches(joint,{organisations:['Brent Libraries']}));
  assert.equal(organisationGroups(rows,[]).get('Hillingdon Libraries').ids.size,0);
  for(const org of ['Mind in Hillingdon','Sport in Mind','Hillingdon Libraries']){
    assert.equal(organisersFor({org,venue:'Northwood Hills Library',resourceId:'hillingdon-libraries'}).length,1);
  }
});
