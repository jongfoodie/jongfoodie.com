// Strong Foodie: "Ask Strong Foodie", the search bot at the bottom right.
//
// This is not AI. It reads the question for a city, a kind of place, a price
// and an occasion, and answers only with places Strong Foodie reviewed
// (best/home.json). Quotes on the cards are the exact words of the review.
// - Shows every open place that has a score. 4 stars or more comes first and a
//   low score is always visible. "Surprise me" picks only from 4 stars or more.
// - Knows nothing about allergies, halal, kosher or opening times: it says so.
// - Runs in the browser: the question is not sent or stored anywhere. With
//   analytics allowed, only the recognised topic and city are counted.
// - "Near me" asks for the location only after a tap and keeps it in the page.

import { normalise, isPublished, placeUrl, thumbOf, starText, fold, esc, slugOf, byQuality } from "./sf-core.js?v=3";

const MIN = 4, STEP = 3;
const APP = 'https://apps.apple.com/app/id6799647380';

// key, words for the answer, how people ask for it (English and Dutch), what a
// place needs in its name, type or tags, and what counts in the review itself.
const T = (key, label, ask, kind, text, cat) => ({ key, label, ask: new RegExp('\\b(' + ask + ')\\b'), kind: new RegExp(kind), text: text ? new RegExp(text) : null, cat });
export const TOPICS = [
  T('ramen', 'ramen', 'ramen|noodles?|noedels?', 'ramen', 'ramen|noodle'),
  T('sushi', 'sushi', 'sushi', '\\bsushi', '\\bsushi'),
  T('burger', 'burgers', '(ham|smash)?burgers?|smash ?burgers?', 'burger', 'burger'),
  T('pizza', 'pizza', 'pizzas?|pizzeria', 'pizza', 'pizza'),
  T('taco', 'tacos', 'tacos?|birria|taqueria', 'taco|taqueria', 'taco'),
  T('steak', 'steak', 'steaks?|biefstuk|steakhouse|entrecote', 'steak|biefstuk', 'steak|entrecote'),
  T('sandwich', 'sandwiches', 'sandwich(es)?|broodjes?|sandwiches|bagels?|toast(ie)?s?|tosti', 'sandwich|bagel|focaccia|pistolet', 'sandwich|bagel'),
  T('fries', 'fries', 'fries|friet(jes)?|patat|chips', 'fries|friet', 'fries|frites'),
  T('wings', 'chicken wings', 'wings', 'wings', 'wings'),
  T('chicken', 'chicken', 'chicken|kip', 'chicken|wings', 'chicken|poulet'),
  T('pasta', 'pasta', 'pasta', 'pasta|italian', 'pasta'),
  T('pastry', 'pastries', 'pastr(y|ies)|croissants?|bakery|bakeries|bakker(ij)?|gebak|donuts?|dessert|sweets?|zoet', 'pastr(y|ies)|bakery|donut', 'pastr(y|ies)|croissant|donut'),
  T('seafood', 'seafood', 'seafood|fish|vis|lobster|kreeft|shrimps?|octopus', 'seafood', 'seafood|lobster|octopus|shrimp'),
  T('vegan', 'vegan food', 'vegan|veganistisch|plant ?based', 'vegan', 'vegan|without any animal'),
  T('italian', 'Italian food', 'italian|italiaans?e?', 'italian|trattoria|neapolitan', null),
  T('mexican', 'Mexican food', 'mexican|mexicaans?e?', 'mexican|taco', null),
  T('japanese', 'Japanese food', 'japanese|japans?e?', 'japanese|sushi|ramen|izakaya', 'japanese|izakaya'),
  T('korean', 'Korean food', 'korean|koreaans?e?|kimchi', 'korean', 'korean|kimchi'),
  T('vietnamese', 'Vietnamese food', 'vietnamese|vietnamees|banh mi', 'vietnamese|banh mi', null),
  T('french', 'French food', 'french food|french restaurants?|french|frans?e?', 'french', null),
  T('caribbean', 'Caribbean food', 'caribbean|caribisch', 'caribbean', null),
  T('dutch', 'Dutch food', 'dutch|croquettes?|kroket(ten)?|hollands?e?', 'dutch', null),
  T('asian', 'Asian food', 'asian|aziatisch', 'asian|japanese|korean|vietnamese|\\bsushi|ramen', 'asian'),
  T('coffee', 'coffee', 'coffee|koffie|cafes?|matcha|cappuccino|espresso', 'coffee|cafe', 'coffee|espresso|matcha'),
  T('breakfast', 'breakfast', 'breakfast|ontbijt(en)?', 'breakfast|brunch', 'breakfast'),
  T('brunch', 'brunch', 'brunch(en)?', 'brunch', 'brunch'),
  T('lunch', 'lunch', 'lunch(en)?', 'lunch|sandwich|brunch|bagel', 'lunch'),
  T('cocktail', 'cocktails and drinks', 'cocktails?|drinks?|bars?|drankjes?|borrel(en)?|wine|wijn|beers?|bier|speakeas(y|ies)|nightlife', '\\bbar\\b|cocktail|speakeasy|craft beer|tequila|drink', 'cocktail|wine selection', 'drink'),
  T('date', 'a date', 'date|dates|date ?night|romantic|romantisch|anniversary', 'date night|romantic', 'romantic|cozy|cosy'),
  T('birthday', 'a birthday', 'birthday|verjaardag', 'birthday', 'birthday'),
  T('view', 'a great view', 'views?|uitzicht|rooftops?|dakterras', 'view|rooftop', 'views?\\b|rooftop'),
  T('beach', 'the beach', 'beach|beach ?clubs?|strand(tent)?', 'beach club|over the water|ocean', 'beach club|feet in the sea|sea views'),
  T('music', 'live music', 'live music|live muziek', 'live music', 'live music'),
  T('gem', 'hidden gems', 'hidden gems?|hidden|secret|local favou?rites?|verborgen', 'hidden gem|local favou?rite', 'hidden (bakery )?gem|best kept secret'),
  T('fine', 'fine dining', 'fine ?dining|fancy|chi(c|que)|michelin|luxury|luxe|luxurious|special occasion', 'fine dining|luxury', 'fine dining'),
  T('hotel', 'hotels', 'hotels?|stay|sleep|overnachten|slapen', '^stay', null, 'stay'),
  T('gym', 'gyms', 'gyms?|work ?out|fitness|sportschool|sporten', '^health', null, 'health'),
  T('museum', 'museums', 'museums?|musea|culture|cultuur|art|kunst', '^culture', null, 'culture'),
  T('shop', 'shops', 'shops?|shopping|winkels?|clothes|clothing|kleding|stores?', '^shop', null, 'shop'),
  T('dinner', 'dinner', 'dinner|diner(en)?|avondeten|restaurants?|eat|eten|food|foodspots?|hungry|honger', '^eat', null, 'eat'),
];
const BROAD = new Set(['dinner']);

const CITY_WORDS = { 'la': 'Los Angeles', 'l.a.': 'Los Angeles', 'the hague': 'Den Haag', 'hague': 'Den Haag', 'milaan': 'Milan', 'milano': 'Milan', 'vegas': 'Las Vegas', 'dallas': 'Addison', 'haarlem': 'Overveen', 'bloemendaal': 'Overveen', 'west hollywood': 'Los Angeles', 'weho': 'Los Angeles', 'hollywood': 'Los Angeles', 'venice beach': 'Los Angeles', 'beverly hills': 'Los Angeles', 'la jolla': 'San Diego', 'oranjestad': 'Aruba', 'palm beach': 'Aruba', 'new west': 'Amsterdam', 'nieuw-west': 'Amsterdam', 'noord': 'Amsterdam' };
const COUNTRY_WORDS = { 'netherlands': 'Netherlands', 'holland': 'Netherlands', 'nederland': 'Netherlands', 'usa': 'United States', 'america': 'United States', 'united states': 'United States', 'amerika': 'United States', 'california': 'United States', 'turkey': 'Turkey', 'turkije': 'Turkey', 'thailand': 'Thailand', 'italy': 'Italy', 'italie': 'Italy' };
// Words that carry no search meaning of their own.
const STOP = new Set(('a an the i im we us you me my our is are was be do does did can could would should will have has had want wanna need like love looking look find search show tell give get got go going know recommend recommendation recommendations suggest suggestion suggestions best good great nice top better favourite favorite tasty delicious amazing really very most some any one place places spot spots somewhere something anything where what which who how when there here this that these those in at on of for to from with and or but near around close by table tables book booking reserve reservation tafel under below less than max maximum up about euro euros eur dollar dollars price prices cheap cheaper budget affordable expensive please thanks today tonight tomorrow now weekend week night evening morning afternoon day friends friend friendly group two people person visit city town area ' +
  'ik wij we je jij mij mijn een de het is zijn was kan kun wil wilt zoek zoeken vind weet beste goede goed lekker lekkere leuk leuke mooie plek plekken plekje ergens iets waar wat welke wie hoe er hier daar in op bij van voor naar met en of maar niet onder goedkoop goedkope duur dure tot euro vandaag vanavond morgen nu avond ochtend middag dag vrienden graag tip tips also too else other another more so just not no yes ok okay out').split(' '));
const has = (t, w) => new RegExp('(^|[^a-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])').test(t);

// "€11.95", "13,50", "100,00 +" → a number of euros. Words ("Luxury") → null.
export function priceOf(p) {
  const m = /(\d+(?:[.,]\d{1,2})?)/.exec(String(p.price || ''));
  return m && !/\$/.test(p.price) ? Number(m[1].replace(',', '.')) : null;
}
const baseName = p => p.name.split(/:| \/\/ | \(/)[0].trim();
const NAME_SKIP = /\b(amsterdam|aruba|rotterdam|venice|hollywood|west|west hollywood|restaurant|cafe|city|hotel|hotels|the|las vegas|los angeles|bar|museum|burger|sandwich)\b/g;
const nameKey = s => fold(s).replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// The place somebody names: "is Brioche good?", "bussia".
function namedPlaces(q, places) {
  const t = ' ' + nameKey(q) + ' ';
  const hit = places.map(p => {
    const full = nameKey(baseName(p));
    const core = full.replace(NAME_SKIP, ' ').replace(/\s+/g, ' ').trim();
    if (t.includes(' ' + full + ' ') && !TOPICS.some(x => x.ask.test(full) && full.split(' ').length === 1)) return [p, full.length + 50];
    if (core.length >= 4 && t.includes(' ' + core + ' ') && !STOP.has(core) && !TOPICS.some(x => x.ask.test(core))) return [p, core.length];
    return null;
  }).filter(Boolean).sort((a, b) => b[1] - a[1]);
  return hit.filter(h => h[1] === hit[0][1]).map(h => h[0]);
}
const km = (a, b) => { const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };

// Three dishes at Maijard: the best one first, the others after the other restaurants.
function onePerPlace(list) {
  const seen = new Set(), again = [];
  const first = list.filter(p => {
    const w = nameKey(p.name).split(' ')[0], k = (w.length >= 6 ? w : nameKey(baseName(p))) + '|' + p.destination;
    if (seen.has(k)) { again.push(p); return false; }
    return seen.add(k);
  });
  return first.concat(again);
}
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

// question + places + what the talk was about → { text, places, chips, ctx }
export function answer(question, all, ctx = {}, opts = {}) {
  const q = fold(question).replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
  const good = all.filter(p => !p.member && !p.closed && p.rating);
  const counts = new Map(); good.forEach(p => p.destination && counts.set(p.destination, (counts.get(p.destination) || 0) + 1));
  const cities = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a));
  const cityChips = cities.slice(0, 4);
  const start = ['Best burger in Amsterdam', 'Coffee in Los Angeles', 'Date night in Aruba', 'Lunch under €15'];
  const say = (text, extra = {}) => ({ text, places: [], chips: start, ctx, topic: '', city: '', ...extra });

  if (!q) return say('Type what you are looking for, like "pizza in Amsterdam".');
  if (/\b(allerg\w*|halal|kosher|koosjer|celiac|coeliac|nut free|lactose|lactosevrij|pregnan\w*|zwanger)\b/.test(q))
    return say('I can\'t answer that safely. The reviews don\'t cover allergies, halal, kosher or other dietary needs. Please ask the restaurant directly before you go.', { topic: 'diet' });
  if (/\b(open (now|today|late|on)|opening (hours|times?)|openingstijd\w*|nu open|what time)\b/.test(q) && !namedPlaces(q, all).length)
    return say('I don\'t know opening times. Pick a place first, then check its page or call ahead.', { topic: 'hours' });
  if (/^(hi|hey|hello|hallo|hoi|yo|good (morning|afternoon|evening)|goede\w*)\b[^a-z]*$/.test(q)) return say('Hi! What are you in the mood for, and in which city?', { chips: start });
  if (/^(thanks?( you)?|thx|bedankt|dank\w*|ok(ay)?|great|top)\b[^a-z]*$/.test(q)) return say('Enjoy your meal!');
  if (/\b(are you (an? )?(ai|bot|robot|human|real|person)|who are you|wie ben je|chatgpt|ben je)\b/.test(q)) return say('I\'m a search bot, not a person and not AI. I look through the reviews by Merdan of Strong Foodie. Every answer comes from those reviews.');
  if (/\b(contact|e-?mail|advertis\w*|collab\w*|partner\w*|samenwerk\w*)\b/.test(q)) return say('Send an email to info@strongfoodie.com. A score is never for sale.', { link: ['mailto:info@strongfoodie.com', 'Send an email'] });
  if (/\b(app|download|android)\b/.test(q)) return say('The Strong Foodie app is free and works on iPhone.', { link: [APP, 'Get the app'] });
  if (/\b(surprise|verras|random)\b/.test(q)) {
    const from = onePerPlace(good.filter(p => p.cat === 'eat' && p.rating >= MIN && (!ctx.city || p.destination === ctx.city)));
    const p = from[Math.floor((opts.random || Math.random)() * from.length)];
    return say(`How about this one${ctx.city ? ' in ' + ctx.city : ''}?`, { places: p ? [p] : [], chips: ['Surprise me', ...cityChips.slice(0, 2).map(c => 'Food in ' + c)], topic: 'surprise' });
  }

  // Where?
  const near = opts.near && /\b(near me|near by|nearby|close to me|around me|in de buurt|dichtbij|bij mij)\b/.test(q);
  if (!opts.near && /\b(near me|near by|nearby|close to me|around me|in de buurt|dichtbij|bij mij)\b/.test(q))
    return say('Tap the button to use your location, or type a city. Your location stays on your phone.', { askNear: true, chips: cityChips.map(c => 'Food in ' + c), topic: 'near' });
  let city = cities.filter(c => has(q, fold(c))).sort((a, b) => b.length - a.length)[0] || '';
  if (!city) { const w = Object.keys(CITY_WORDS).sort((a, b) => b.length - a.length).find(w => has(q, w)); if (w) city = CITY_WORDS[w]; }
  const country = !city && Object.keys(COUNTRY_WORDS).find(w => has(q, w)) || '';
  const anywhere = /\b(anywhere|any city|worldwide|every city|all cities|overal|wereldwijd|everywhere)\b/.test(q);

  // A place by name, unless the name is only part of a search.
  const named = namedPlaces(q, all.filter(p => !p.member));
  if (named.length) {
    const here = city ? named.filter(p => p.destination === city) : named;
    const show = onePerPlace(here.length ? here : named).slice(0, STEP), p = show[0];
    const text = show.length > 1 ? 'These are the ones Strong Foodie reviewed:'
      : p.closed ? `${baseName(p)} is marked as permanently closed.`
      : !p.rating ? `${baseName(p)} is on Strong Foodie, but it has no score yet.`
      : p.rating < MIN ? `${baseName(p)} got ${p.rating} out of 5 from Strong Foodie.`
      : `Yes, ${baseName(p)} got ${p.rating} out of 5 from Strong Foodie.`;
    return say(text, { places: show, chips: p.destination ? [`Food in ${p.destination}`, 'Surprise me'] : start, ctx: { ...ctx, city: p.destination || ctx.city }, topic: 'name', city: p.destination });
  }

  // How much?
  const cash = /(?:under|below|less than|max(?:imum)?|up to|cheaper than|onder|tot|minder dan)\s*(?:de\s*)?(?:€|eur(?:o)?|\$)?\s*(\d{1,3})\b(?!\s*(?:pers|people|mensen|km|min))/.exec(q) || /(?:€|\$)\s*(\d{1,3})\b/.exec(q) || /\b(\d{1,3})\s*(?:€|euros?|eur)\b/.exec(q);
  let max = cash ? Number(cash[1]) : (/\b(cheap|cheaper|budget|affordable|goedkoop|goedkope|goedkoper)\b/.test(q) ? 15 : null);

  // What?
  const clean = q.replace(/\b(palm|venice) beach\b/g, ' ');
  let topics = TOPICS.filter(t => t.ask.test(clean));
  if (topics.length > 1) topics = topics.filter(t => !BROAD.has(t.key));
  const isNew = topics.length > 0;

  // Words nobody taught me: look them up in the reviews.
  let rest = clean;
  cities.concat(Object.keys(CITY_WORDS), Object.keys(COUNTRY_WORDS)).forEach(w => { rest = rest.replace(new RegExp('\\b' + fold(w).replace(/[.]/g, '\\.') + '\\b', 'g'), ' '); });
  TOPICS.forEach(t => { rest = rest.replace(new RegExp(t.ask.source, 'g'), ' '); });
  const words = rest.split(/[^a-z']+/).map(w => w.replace(/'s$|'/g, '')).filter(w => w.length > 2 && !STOP.has(w) && !/^(near|buurt|anywhere|worldwide|everywhere|cities|every|all|out)$/.test(w));
  // "pizza in Paris": the word after "in" that is not a known city.
  const away = !city && !country ? (/\bin ([a-z][a-z' -]{2,30}?)(?= (?:under|for|with|voor|onder|met)\b|[?!.,]|$)/.exec(clean) || [])[1] : '';
  const unknownCity = away && words.includes(away.split(' ')[0]) && !good.some(p => p._place.includes(away) || p._text.includes(away)) ? away : '';
  if (unknownCity) {
    const name = unknownCity.split(' ').filter((w, i) => !i || !STOP.has(w)).join(' ').replace(/\b\w/g, c => c.toUpperCase());
    return say(`Strong Foodie has no reviews in ${name} yet. These are the cities with the most places:`, { chips: cityChips.map(c => (topics[0] ? topics[0].key === 'dinner' ? 'Food' : topics[0].label[0].toUpperCase() + topics[0].label.slice(1) : 'Food') + ' in ' + c), topic: 'no-city' });
  }

  // Follow-up questions keep the subject: "burger in Amsterdam", then "and under €15?".
  if (!isNew && !words.length && ctx.topics) topics = TOPICS.filter(t => ctx.topics.includes(t.key));
  if (!city && !country && !near && !anywhere && ctx.city) city = ctx.city;
  if (max == null && !isNew && !words.length && ctx.max && (city !== ctx.city)) max = ctx.max;
  if (!topics.length && !words.length && !city && !country && max == null && !near)
    return say('I didn\'t get that. Tell me what you want to eat or do, and in which city.');

  const inPlace = p => near ? p.lat != null : city ? p.destination === city : country ? p.country === COUNTRY_WORDS[country] && (country !== 'california' || /Los Angeles|San Diego/.test(p.destination)) : true;
  const kindOf = p => p._name + ' ' + p._kind;
  const score = (p, ts, ws) => {
    let s = 0;
    for (const t of ts) {
      const v = (t.cat && p.cat === t.cat) || t.kind.test(kindOf(p)) ? 3 : t.text && t.text.test(p._text) ? 1 : 0;
      if (!v || (!t.cat && p.cat !== 'eat' && p.cat !== 'drink' && !['view', 'fine', 'music', 'gem', 'beach'].includes(t.key))) return 0;
      s += v;
    }
    for (const w of ws) { const v = has(kindOf(p), w) ? 3 : has(p._text, w) ? 1 : 0; if (!v) return 0; s += v; }
    return s || (p.cat === 'eat' ? 1 : 0);
  };
  const rank = (pool, ts, ws) => onePerPlace(pool.map(p => [p, score(p, ts, ws)]).filter(x => x[1])
    .sort((a, b) => near ? km(opts.near, a[0]) - km(opts.near, b[0]) : (b[0].rating >= MIN) - (a[0].rating >= MIN) || (b[1] >= 3) - (a[1] >= 3) || byQuality(a[0], b[0])).map(x => x[0]));
  const known = words.filter(w => good.some(p => has(kindOf(p), w) || has(p._text, w)));
  const strange = words.filter(w => !known.includes(w));
  let use = known;
  let found = rank(good.filter(inPlace), topics, use);
  // An extra word that matches nothing together with the topic is dropped.
  if (!found.length && topics.length && use.length) { use = []; found = rank(good.filter(inPlace), topics, use); }
  if (!topics.length && !use.length && strange.length)
    return say(`I found nothing about "${strange.slice(0, 2).join(' ')}" in the reviews. Try a dish, a kind of place or a city.`, { topic: 'unknown' });

  const what = use.length && !topics.length ? `"${use.join(' ')}"` : topics.length ? list(topics.map(t => t.key === 'dinner' ? 'food' : t.label)) : 'food';
  const place = near ? ' near you' : city ? ' in ' + city : country ? ' in ' + (COUNTRY_WORDS[country] === 'United States' && country === 'california' ? 'California' : /^(Netherlands|United States)$/.test(COUNTRY_WORDS[country]) ? 'the ' + COUNTRY_WORDS[country] : COUNTRY_WORDS[country]) : '';
  const next = { city: near || anywhere ? '' : city, topics: topics.map(t => t.key), max: max || null };
  const tag = { ctx: next, topic: topics.map(t => t.key).join('+') || 'other', city: city || '' };

  if (near) {
    const close = found.filter(p => km(opts.near, p) <= 25);
    if (!close.length) {
      const p = found[0];
      return say(p ? `Nothing within 25 km for ${what}. The closest one is ${Math.round(km(opts.near, p)).toLocaleString('en-US')} km away, in ${p.destination || p.country}.` : `I found nothing for ${what}.`, { ...tag, places: p ? [p] : [], chips: cityChips.map(c => 'Food in ' + c) });
    }
    found = close;
  }
  let note = '';
  // Say what was left out, so nobody thinks it was checked.
  const low = found.length && found.slice(0, STEP).every(p => p.rating < MIN) ? 'Not a top score, but this is what there is.' : '';
  const doubt = /\bgluten/.test(q) ? 'If you have coeliac disease, ask the restaurant first.' : strange.length ? `The reviews say nothing about "${strange.slice(0, 2).join(' ')}", so I left that out.` : '';
  if (max != null && found.length) {
    const priced = found.filter(p => priceOf(p) != null && priceOf(p) <= max);
    if (!priced.length) {
      const any = found.slice(0, STEP);
      return say(`I know no price under €${max} for ${what}${place}. These fit the rest of your question. Check the price before you go.`, { ...tag, places: any, more: found.slice(STEP), chips: chipsFor() });
    }
    note = ` with a price of €${max} or less in the review`;
    found = priced;
  }
  function chipsFor() {
    const c = [], lab = topics.length ? topics[0].key === 'dinner' ? 'Food' : topics[0].label.replace(/^(a|the) /, '') : 'Food', L = lab[0].toUpperCase() + lab.slice(1);
    if (max == null && topics.every(t => !['stay', 'health', 'culture', 'shop'].includes(t.cat)) && found.length > 1 && found.some(p => priceOf(p) != null && priceOf(p) <= 15)) c.push('Under €15');
    cities.filter(x => x !== city && !(found.length && found.every(p => p.destination === x)) && rank(good.filter(p => p.destination === x), topics, []).length).slice(0, 2).forEach(x => c.push(`${L} in ${x}`));
    c.push('Surprise me');
    return c;
  }
  if (found.length) {
    const n = found.length, shown = Math.min(n, STEP);
    const head = n === 1 ? `One place for ${what}${place}${note}:` : n > shown ? `${n} places for ${what}${place}${note}. ${near ? 'The closest' : 'Start with these'}:` : `${n} places for ${what}${place}${note}:`;
    return say([doubt, low, head].filter(Boolean).join(' '), { ...tag, places: found.slice(0, STEP), more: found.slice(STEP), chips: chipsFor() });
  }
  // Nothing here: the same thing in another city, or the best of this city.
  const other = rank(good, topics, []).filter(p => !inPlace(p));
  if (topics.length && other.length)
    return say(`Strong Foodie has no pick for ${what}${place} yet. In other cities there is:`, { ...tag, places: other.slice(0, STEP), more: other.slice(STEP), chips: city ? ['Food in ' + city, 'Surprise me'] : start });
  if (city) return say(`I found nothing for ${what}${place}. These are the best places there:`, { ...tag, places: onePerPlace(good.filter(inPlace).sort(byQuality)).slice(0, STEP), chips: ['Surprise me'] });
  return say(`I found nothing for ${what} in the reviews. Try a dish, a kind of place or a city.`, tag);
}

// ── The window ───────────────────────────────────────────────────────────
const CSS = `
.ask-btn { position: fixed; right: 16px; bottom: calc(16px + env(safe-area-inset-bottom)); z-index: 9000; border: 0; border-radius: 28px; background: #B4471A; color: #fff; font: 600 15px 'DM Sans', system-ui, sans-serif; padding: 13px 18px; min-height: 48px; box-shadow: 0 8px 24px rgba(26,18,8,0.28); cursor: pointer; }
.ask-btn[hidden], .ask[hidden] { display: none; }
.ask-ic { display: none; }
/* On a phone a small round button, so it does not cover names and buttons. */
@media (max-width: 700px) { .ask-btn { width: 52px; height: 52px; padding: 0; border-radius: 50%; } .ask-tx { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; } .ask-ic { display: block; margin: auto; } }
.ask { position: fixed; right: 16px; bottom: 16px; z-index: 9600; width: 390px; height: min(640px, calc(100dvh - 32px)); background: #FAF7F2; color: #1A1208; border-radius: 20px; box-shadow: 0 20px 60px rgba(26,18,8,0.35); display: flex; flex-direction: column; overflow: hidden; font-family: 'DM Sans', system-ui, sans-serif; text-align: left; }
@media (max-width: 560px) { .ask { inset: 0; width: auto; height: 100dvh; border-radius: 0; } }
.ask * { box-sizing: border-box; }
.ask-top { background: #1A1208; color: #fff; padding: 14px 12px 14px 18px; padding-top: calc(14px + env(safe-area-inset-top)); display: flex; align-items: center; gap: 10px; }
.ask-top h2 { font: 700 19px 'Playfair Display', Georgia, serif; margin: 0; color: #fff; }
.ask-top p { margin: 2px 0 0; font-size: 12.5px; line-height: 1.35; color: rgba(255,255,255,0.75); }
.ask-top div { flex: 1; min-width: 0; }
.ask-x { width: 44px; height: 44px; border: 0; background: none; color: #fff; font-size: 20px; cursor: pointer; border-radius: 50%; }
.ask-log { flex: 1; overflow-y: auto; padding: 16px 14px; overscroll-behavior: contain; }
.ask-me, .ask-bot { scroll-margin-top: 14px; }
.ask-me { margin: 14px 0 10px auto; width: fit-content; max-width: 85%; background: #1A1208; color: #fff; border-radius: 16px 16px 4px 16px; padding: 10px 14px; font-size: 15px; line-height: 1.4; overflow-wrap: anywhere; }
.ask-bot { margin: 0 0 10px; font-size: 15px; line-height: 1.5; color: #1A1208; max-width: 94%; }
.ask-card { display: flex; gap: 12px; background: #fff; border: 1px solid rgba(26,18,8,0.12); border-radius: 14px; padding: 10px; margin-bottom: 8px; text-decoration: none; color: #1A1208; }
.ask-pic { flex: 0 0 78px; height: 92px; border-radius: 10px; overflow: hidden; background: #EFE7DA; display: flex; align-items: center; justify-content: center; font-size: 28px; }
.ask-pic img { width: 100%; height: 100%; object-fit: cover; display: block; }
.ask-card b { display: block; font: 700 16px/1.25 'Playfair Display', Georgia, serif; }
.ask-card span.m { display: block; font-size: 13px; color: #6B5B47; margin: 3px 0; }
.ask-card span.s { color: #B4471A; font-weight: 600; }
.ask-card span.r { display: block; font-size: 13.5px; line-height: 1.4; color: #3D2F1A; }
.ask-row { display: flex; flex-wrap: wrap; gap: 8px; margin: 4px 0 6px; }
.ask-row button, .ask-row a { border: 1px solid rgba(26,18,8,0.2); background: #fff; color: #1A1208; border-radius: 22px; padding: 9px 14px; min-height: 42px; font: 500 14px 'DM Sans', system-ui, sans-serif; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; }
.ask-row a.app { background: #B4471A; border-color: #B4471A; color: #fff; font-weight: 600; }
.ask-form { display: flex; gap: 8px; padding: 10px 12px calc(10px + env(safe-area-inset-bottom)); border-top: 1px solid rgba(26,18,8,0.12); background: #fff; }
.ask-form input { flex: 1; min-width: 0; border: 1px solid rgba(26,18,8,0.25); border-radius: 24px; padding: 11px 16px; font: 400 16px 'DM Sans', system-ui, sans-serif; background: #fff; color: #1A1208; }
.ask-form button { border: 0; border-radius: 24px; background: #1A1208; color: #fff; padding: 0 18px; min-height: 46px; font: 600 15px 'DM Sans', system-ui, sans-serif; cursor: pointer; }
.ask :focus-visible, .ask-btn:focus-visible { outline: 3px solid #D4521A; outline-offset: 2px; }
@media (max-width: 560px) { html.ask-open { overflow: hidden; } }
`;

export function quote(text, n = 105) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, '').replace(/[,.;:]$/, '') + '…';
}

function card(p, site) {
  const src = p.photos[0] && !/^fsimg:/.test(p.photos[0]) ? (thumbOf(p.photos[0]) || p.photos[0]) : '';
  const price = priceOf(p) != null ? (/€/.test(p.price) ? p.price : '€' + String(p.price).trim()) : '';
  return `<a class="ask-card" href="${site}${placeUrl(p)}">
    <span class="ask-pic">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : esc(p.emoji)}</span>
    <span><b>${esc(p.name)}</b><span class="m">${p.rating ? `<span class="s" aria-label="${p.rating} out of 5">${starText(p.rating)}</span> · ` : ''}${esc(p.where)}${price ? ' · ' + esc(price) : ''}</span>${p.review ? `<span class="r">${esc(quote(p.review))}</span>` : ''}</span></a>`;
}

export async function loadAskPlaces() {
  const res = await fetch('/best/home.json');
  if (!res.ok) throw new Error('home.json ' + res.status);
  const data = (await res.json()).places, now = new Date(), out = [];
  Object.keys(data).forEach(coll => data[coll].forEach(r => { if (isPublished(r, now)) out.push(normalise(coll, r.id, r, false)); }));
  return out;
}

const allowed = () => { try { return localStorage.getItem('jf_cookie_consent') === 'accepted'; } catch (e) { return false; } };

export function mountAsk({ load = loadAskPlaces, site = '' } = {}) {
  if (document.getElementById('sfAsk')) return;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const btn = document.createElement('button');
  btn.className = 'ask-btn'; btn.type = 'button'; btn.innerHTML = '<svg class="ask-ic" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H11l-5 4v-4H4z"/></svg><span class="ask-tx">Ask Strong Foodie</span>'; btn.setAttribute('aria-haspopup', 'dialog');
  const box = document.createElement('section');
  box.className = 'ask'; box.id = 'sfAsk'; box.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Ask Strong Foodie');
  box.innerHTML = `<div class="ask-top"><div><h2>Ask Strong Foodie</h2><p>A search bot, using only our own reviews.</p></div><button class="ask-x" type="button" aria-label="Close">✕</button></div>
    <div class="ask-log" role="log" aria-live="polite"></div>
    <form class="ask-form"><input type="text" name="q" maxlength="120" autocomplete="off" enterkeyhint="send" placeholder="Pizza in Amsterdam" aria-label="Your question"><button type="submit">Ask</button></form>`;
  document.body.append(btn, box);
  const log = box.querySelector('.ask-log'), form = box.querySelector('form'), input = form.q;
  let places = null, ctx = {}, last = '', near = null;
  const add = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; log.appendChild(d); return d; };
  const chips = (row, items) => items.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.onclick = () => ask(c); row.appendChild(b); });

  function show(r, from) {
    add('ask-bot', esc(r.text));
    if (r.places.length) add('', r.places.map(p => card(p, site)).join(''));
    const row = add('ask-row', '');
    if (r.more && r.more.length) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = `Show ${Math.min(STEP, r.more.length)} more`;
      b.onclick = () => { b.remove(); const at = add('ask-bot', 'More places:'); show2(r); at.scrollIntoView({ block: 'start' }); };
      row.appendChild(b);
    }
    if (r.askNear) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Use my location'; b.onclick = locateMe; row.appendChild(b); }
    chips(row, r.chips || []);
    if (r.link) row.insertAdjacentHTML('afterbegin', `<a class="app" href="${esc(r.link[0])}">${esc(r.link[1])}</a>`);
    else if (r.places.length) row.insertAdjacentHTML('beforeend', `<a class="app" href="${APP}" target="_blank" rel="noopener">Get the app</a>`);
    (from || log.lastChild).scrollIntoView({ block: 'start' });
  }
  function show2(r) {
    add('', r.more.slice(0, STEP).map(p => card(p, site)).join(''));
    const left = r.more.slice(STEP);
    if (left.length) { const row = add('ask-row', ''), b = document.createElement('button'); b.type = 'button'; b.textContent = `Show ${Math.min(STEP, left.length)} more`; b.onclick = () => { row.remove(); show2({ more: left }); }; row.appendChild(b); }
  }
  function locateMe() {
    const wait = add('ask-bot', 'Looking for your location…');
    const fail = () => { wait.textContent = 'I couldn\'t get your location. Type a city instead.'; };
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(g => { wait.remove(); near = { lat: g.coords.latitude, lng: g.coords.longitude }; run(last, null); }, fail, { timeout: 10000, maximumAge: 300000 });
  }
  async function run(q, from) {
    if (!places) {
      const wait = add('ask-bot', 'One moment…');
      try { places = await load(); wait.remove(); } catch (e) { wait.textContent = 'I couldn\'t load the reviews. Check your connection and try again.'; return; }
    }
    const r = answer(q, places, ctx, { near });
    ctx = r.ctx || ctx;
    // Counted only when analytics cookies were accepted, and never the question itself.
    if (allowed() && typeof window.gtag === 'function') window.gtag('event', 'ask_strong_foodie', { ask_topic: r.topic, ask_city: r.city, ask_results: r.places.length });
    show(r, from);
  }
  function ask(q) {
    q = q.trim().slice(0, 120); if (!q) return;
    last = q;
    return run(q, add('ask-me', esc(q)));
  }
  const close = () => { box.hidden = true; btn.hidden = false; document.documentElement.classList.remove('ask-open'); btn.focus(); };
  btn.onclick = () => {
    box.hidden = false; btn.hidden = true; document.documentElement.classList.add('ask-open');
    if (!log.children.length) { add('ask-bot', 'What are you looking for? Name a dish, a kind of place or a city.'); chips(add('ask-row', ''), ['Best burger in Amsterdam', 'Coffee in Los Angeles', 'Date night in Aruba', 'Lunch under €15', 'Surprise me']); }
    if (matchMedia('(min-width: 561px)').matches) input.focus(); else box.querySelector('.ask-x').focus();
  };
  box.querySelector('.ask-x').onclick = close;
  box.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  form.addEventListener('submit', e => { e.preventDefault(); const q = input.value; input.value = ''; ask(q); });
}
