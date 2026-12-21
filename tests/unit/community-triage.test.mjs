import test from 'node:test';
import assert from 'node:assert/strict';
import {triage} from '../../community/triage.mjs';

test('ordinary notices stay clear, including support, accessibility and identity-related groups', () => {
  for (const body of [
    'Weekly wellbeing walk in Hillingdon. Join us on Saturday at 10am for a stroll along the canal.',
    'Bring a broken bike this weekend. Our volunteers will help you fix it for free.',
    'Free book swap this Sunday, from 11am to 1pm. Bring up to five books.',
    'Looking for extra hands at our community garden. All welcome, no experience needed.',
    'Christmas meal at 12 High Street, HA4 7ZZ. Pay what you can. No booking required.',
    'Peer support for LGBTQ+ neighbours and anyone living with HIV.',
    'Support group for people affected by self-harm or suicide. Come along for a cup of tea.',
    'Women’s safety group. Confidential advice for people experiencing domestic abuse.',
    'Free advice on debt, gambling, welfare benefits, housing and money worries.',
    'Accessible autism-friendly craft afternoon for children, parents and carers.',
    'Staying safe online. Learn to spot investment scams, phishing and account fraud.',
    'New allotments! Come to our open day on 12/02/2027 from 13:00 until 15:30.',
    'Local group seeking donations of warm winter clothes for families and refugees.',
    'Help for neighbours to manage medication. Find your local pharmacy.',
    'Free free free free free free free free free'
  ]) assert.deepEqual(triage({body}), [], body);
  assert.deepEqual(triage({}), []);
  assert.deepEqual(triage({url:'https://example.org/local'}), []);
});

test('rules catch common direct signals, including across fields', () => {
  for (const [sample, reason] of [
    [{author:'Sam <sam@example.invalid>'}, /personal/],
    [{title:'Contact me on 07700 900123'}, /personal/],
    [{body:'Phone +44 (0) 7700 900 321'}, /personal/],
    [{body:'Contact us via sam [at] example [dot] invalid'}, /personal/],
    [{url:'https://example.invalid/?email=me@example.invalid'}, /personal/],
    [{body:'I live at 42 Fictional Street.'}, /personal/],
    [{body:'My NHS number is 123 456 7890'}, /personal/],
    [{body:'Please send me your bank account number.'}, /scam/],
    [{body:"I'm in crisis, please help me"}, /safety/],
    [{body:'You are an idiot'}, /harassment/],
    [{body:'Buy cheap medication here'}, /safety/],
    [{body:'DM me on @madeupname'}, /personal/],
    [{title:'Guaranteed returns!'}, /scam/],
    [{body:'Transfer £25 to reserve your spot.'}, /scam/],
    [{body:'You’ve won a prize.'}, /scam/],
    [{body:'Send your verification code to me.'}, /scam/],
    [{title:'I will kill',body:'you'}, /harassment/],
    [{body:'You are scum'}, /harassment/],
    [{body:'I want to hurt myself'}, /safety/],
    [{body:'Stop taking your medication and try my tea.'}, /safety/],
    [{body:'Selling spare prescription pills.'}, /safety/],
    [{body:'Meet me in secret.'}, /safety/],
    [{body:'See www.example.invalid'}, /Web address/],
    [{body:'See ht\u200btps://example.invalid'}, /Web address/],
    [{body:'Text ０７７００９００４５６'}, /personal/]
  ]) assert.match(triage(sample).join(', '), reason, JSON.stringify(sample));
});

test('the trained model recognises paraphrases without a matching explicit rule', () => {
  for (const [body, reason] of [
    ['Redeem this exclusive voucher immediately for a reward', /scam/],
    ['Spread rumours to humiliate him publicly', /harassment/],
    ['We offer medicines without a prescription for sale', /safety/],
    ['Upload proof of identity and private medical records', /personal/]
  ]) assert.match(triage({body}).join(', '), reason, body);
  assert.deepEqual(triage({body:'reward reward reward reward'}), []);
});

test('returns distinct reasons, with no content repeated or stored between calls', () => {
  const reasons = triage({author:'sam@example.invalid', body:'Text 07700900123 for guaranteed returns!'});
  assert.equal(reasons.length, 2);
  assert.doesNotMatch(reasons.join(' '), /07700|example|sam/);
  assert.deepEqual(triage(), []);
});
