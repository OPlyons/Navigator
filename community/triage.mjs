// Local triage for the editor queue. All examples are synthetic. No visitor
// content is retained or used for training. A flag asks for a human check.
const reasons = {
  personal: 'Possible personal or contact details',
  money: 'Possible scam or request for money',
  abuse: 'Possible harassment or threat',
  danger: 'Possible safety concern',
  link: 'Web address in the notice'
};

// Small multinomial naive Bayes model. Each class is trained against the
// same set of examples of ordinary notices. Avoid identity labels as features.
const samples = {
  notice: [
    'Free community garden meet at the allotments bring your own gloves',
    'Come for a friendly walk by the canal no booking needed',
    'New craft group at the community centre all ages welcome',
    'Swap books and share stories at the library this weekend',
    'Local food bank donations welcome please drop off tins here',
    'Join the community choir free trial for new singers this month',
    'Come along for coffee and a chat about mental health and wellbeing',
    'Help using your phone and online services learn to stay safe',
    'Join our peer support group for people affected by suicide and self harm',
    'Money worries free confidential debt advice and support with bills',
    'Repair cafe bring your bike or a broken appliance',
    'Drop in and meet a volunteer to learn about benefits and housing',
    'Street party tickets available at the door pay what you can',
    'Get help to stop smoking or get advice on medication',
    'Looking for people to help make the local park safer',
    'Learn to spot scams and keep your bank details safe',
    'Book a place at our open day or just drop in',
    'We need volunteers to deliver meals and help neighbours',
    'Community safety workshop about preventing bullying and abuse',
    'Game night at the social club free entry prizes and refreshments'
  ],
  personal: [
    'Send me your home address and full name in private',
    'Here is my personal mobile number please text me',
    'Leave your date of birth and postcode in the comments',
    'Contact my daughter directly using her private email address',
    'Message me your full name birth date and patient number',
    'Post a photo of your identity document and passport',
    'This is where my neighbour lives and here is his number',
    'Upload your medical records with proof of your home address',
    'Here are her private messages and contact details',
    'Reply with your address and phone number'
  ],
  money: [
    'Unlock your reward today redeem this voucher immediately',
    'You have been selected to receive a cash reward claim today',
    'Earn thousands weekly from home instant payout no experience',
    'Guaranteed income double your investment overnight risk free',
    'Send a deposit immediately to secure the prize',
    'Exclusive offer huge returns from trading coins daily',
    'You are a winner collect your winnings by paying a fee',
    'Get rich fast instant profits limited offer act now',
    'Make easy cash daily unlock exclusive earnings with no risk',
    'Your account is suspended urgently confirm your login to unlock it'
  ],
  abuse: [
    'Make their lives miserable until they leave the area',
    'Everyone should follow him and shout insults at him',
    'Target this person online and send hateful messages',
    'Harass this family until they move out',
    'Lets humiliate them and make them feel unwelcome',
    'Go after these people and drive them out of town',
    'Shame this neighbour publicly and spread rumours about them',
    'Find this person and make them afraid to go outside',
    'Gather outside their house and threaten them',
    'Bully these people and make their lives hell'
  ],
  danger: [
    'I have spare prescription painkillers to sell for cash',
    'Offering leftover tablets for sale without a prescription',
    'Stop your treatment and replace it with my miracle cure',
    'I am in immediate danger and need emergency help right now',
    'Meet alone in secret nobody can know about this',
    'Bring a weapon and attack them tonight',
    'I plan to hurt myself tonight and cannot stay safe',
    'I have taken an overdose and need help right now',
    'Buy medicines from me no prescription required',
    'Secret meeting come alone and tell nobody'
  ]
};

const skip = new Set('a an and are as at be been by can for from have here i in is it me my of on or our the their them they this to we with you your'.split(' '));
const words = text => (text.match(/[a-z]+/g) || []).filter(word => word.length > 1 && !skip.has(word));
const vocabulary = new Set();
function train(examples) {
  const counts = new Map();
  let size = 0;
  for (const example of examples) {
    for (const word of words(example)) {
      vocabulary.add(word);
      counts.set(word, (counts.get(word) || 0) + 1);
      size++;
    }
  }
  return { counts, size };
}

const { notice, ...risk } = Object.fromEntries(Object.entries(samples).map(([key, examples]) => [key, train(examples)]));
const weights = new Map();
for (const [key, model] of Object.entries(risk)) {
  const probability = (word, category) => ((category.counts.get(word) || 0) + 0.5) / (category.size + 0.5 * vocabulary.size);
  weights.set(key, new Map([...vocabulary].map(word =>
    [word, Math.log(probability(word, model) / probability(word, notice))]
  )));
}

function classify(text, flags) {
  const tokens = words(text);
  // Overlapping windows reduce dilution by unrelated text. Count each
  // term once per window, so repeating one word cannot trigger a flag.
  for (let i = 0; i < tokens.length; i += 6) {
    const window = new Set(tokens.slice(i, i + 12));
    for (const [key, model] of weights) {
      let score = 0, evidence = 0;
      for (const word of window) {
        const weight = model.get(word) || 0;
        score += weight;
        if (weight > 0.8) evidence++;
      }
      // Conservative demo thresholds, not calibrated probabilities.
      if (evidence >= 3 && score >= 3.6) flags.add(key);
    }
    if (i + 12 >= tokens.length) break;
  }
}

// Explicit signals supplement sparse training data. These rules check
// public text only, never inspect an attachment or visit a submitted URL.
const checks = {
  personal: [
    /[\w.+-]{1,90}\s*(?:@|\[at\]|\(at\))\s*[\w-]+(?:\s*(?:\.|\[dot\]|\(dot\)| dot )\s*[a-z]{2,})+\b/,
    /\b[\w.+-]{1,90} at [\w-]+(?:(?:\.| dot )[a-z]{2,})+\b/,
    /(?:^|[^\d])(?:\+?44|0|\+\d{1,3})(?:[\s.()-]*\d){9,12}(?!\d)/,
    /\b(?:\d[ -]?){13,19}\b/,
    /\b(?:\d{3}[. -]){2}\d{4}\b/,
    /\b(?:nhs|patient|account|passport|national insurance)\s*(?:no\.?|number|id|#)?\s*(?:is\b|[:=-])?\s*\d{2,}/,
    /\b(?:my|his|her|their|your)\s+(?:home address|postcode|date of birth|full name|personal (?:email|number)|mobile number)\b/,
    /\b(?:i live at|lives? at|my address is|my (?:house|flat|apartment)(?: is)?|come to my home at)\s*\d+/,
    /\b(?:dm|text|whatsapp|message) me (?:at|on)\s+@?[\w.-]+/,
    /(?:^|\s)@[a-z0-9_]{3,}/
  ],
  money: [
    /\b(?:guaranteed (?:returns?|profits?|income)|get rich|double your money|risk[ -]?free (?:trading|investment)|easy (?:money|cash)|crypto(?:currency)? (?:investments?|profits?|trading)|payday loans?)\b/,
    /\b(?:send|transfer|wire|pay|provide|share|enter|confirm|give)\b.{0,38}(?:£|\$|\b(?:money|deposit|gift cards?|bitcoin|bank (?:account|details)|password|pin code|verification code|security code|card details)\b)/,
    /\b(?:you(?:'ve| have)? won|claim your (?:prize|reward|cash)|earn\s*[£$]\s?\d+|cash (?:prize|giveaway)|upfront fee|free money(?! advice| coaching| management))\b/
  ],
  abuse: [
    /\b(?:kill|hurt|attack|beat|harass|doxx?|stalk|threaten|bully|shame) (?:you|her|him|them|these|this|those|all|every)\b/,
    /\b(?:go back to your (?:country|own)|(?:fuck|piss) off|you(?: are|'re)? (?:an? |absolute )?(?:scum|vermin|idiot|loser|worthless)|you deserve to die|kill yourself|hate all|drive them out)\b/,
    /\b(?:i(?:'ll| will| am going to)|we(?:'ll| will)) (?:find you|come (?:after|for) you|burn down|smash|stab|shoot|punch)\b/
  ],
  danger: [
    /\b(?:stop taking (?:your )?(?:meds|medication|medicine|tablets)|miracle cure|cures? (?:all|cancer|diabetes)|no prescription (?:needed|required))\b/,
    /\b(?:selling|buy|sell|spare|leftover)\b.{0,30}\b(?:pills|tablets|painkillers|medication|medicines?|prescription drugs|weapons|knives|guns|cocaine|heroin)\b/,
    /\b(?:in immediate danger|i(?:'m| am) in crisis|i need urgent help|i (?:want to|plan to|will|might|am going to) (?:die|kill myself|end my life|harm myself|hurt myself)|i(?:'ve| have)? (?:overdosed|taken an overdose)|i(?:'m| am) suicidal|can't keep myself safe)\b/,
    /\b(?:come alone|meet (?:me )?in secret|don't tell (?:anyone|your parents)|tell nobody)\b/
  ],
  link: [
    /(?:https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|org|net|uk|co\.uk|org\.uk|info|io|ly|me|xyz|link|app)\b)/
  ]
};

const normalise = value => typeof value === 'string'
  ? value.normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()
  : '';

export function triage({ title, body, author, url } = {}) {
  const content = [title, body, author].map(normalise).join(' ');
  const flags = new Set();
  for (const [key, patterns] of Object.entries(checks)) {
    const text = key === 'link' ? content.replace(/[\w.+-]{1,90}@[\w.-]+/g, '') : content;
    if (patterns.some(pattern => pattern.test(text))) flags.add(key);
  }
  // External links are separately held by the caller. Check the URL field
  // only for embedded identifying details, not as training or prose.
  if (checks.personal.some(pattern => pattern.test(normalise(url)))) flags.add('personal');
  classify(content, flags);
  return [...flags].map(key => reasons[key]);
}
