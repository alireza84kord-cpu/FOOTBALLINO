import assert from 'node:assert/strict';

function shuffledIds(seed) {
  const ids = Array.from({ length: 10 }, (_, i) => i + 1);
  let state = seed >>> 0;
  const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

function generate(seedOrder) {
  const ids = [...seedOrder];
  const seed = new Map(seedOrder.map((id, i) => [id, i + 1]));
  const fixtures = [];
  for (let round = 1; round <= 9; round++) {
    for (let i = 1; i <= 5; i++) {
      const a = ids[i - 1], b = ids[10 - i];
      const pa = seed.get(a), pb = seed.get(b);
      let home, away;
      if ((pa + pb) % 2 === 0) [home, away] = pa < pb ? [a, b] : [b, a];
      else [home, away] = pa > pb ? [a, b] : [b, a];
      fixtures.push({ round, home, away });
    }
    const last = ids[9];
    for (let i = 9; i >= 2; i--) ids[i] = ids[i - 1];
    ids[1] = last;
  }
  return fixtures;
}

for (let seed = 1; seed <= 100; seed++) {
  const fixtures = generate(shuffledIds(seed));
  assert.equal(fixtures.length, 45, '10 clubs must produce 45 fixtures');
  assert.equal(new Set(fixtures.map(x => x.round)).size, 9, 'Season must have 9 rounds');
  for (let round = 1; round <= 9; round++) {
    assert.equal(fixtures.filter(x => x.round === round).length, 5, 'Every round must have 5 fixtures');
  }
  const pairs = fixtures.map(x => [Math.min(x.home, x.away), Math.max(x.home, x.away)].join(':'));
  assert.equal(new Set(pairs).size, 45, 'Every pair of clubs must meet exactly once');
  assert.ok(fixtures.every(x => x.home !== x.away), 'A club cannot play itself');
  for (let club = 1; club <= 10; club++) {
    const home = fixtures.filter(x => x.home === club).length;
    const away = fixtures.filter(x => x.away === club).length;
    assert.ok(home >= 4 && home <= 5, 'Each club must have 4 or 5 home fixtures');
    assert.ok(away >= 4 && away <= 5, 'Each club must have 4 or 5 away fixtures');
  }
}
console.log('League fixture test passed: 100 shuffled draws, 4/5 home-away balance, 45 unique fixtures each.');
