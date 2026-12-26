import test from 'node:test';
import assert from 'node:assert/strict';

function seedBracket(clubCount) {
  let size=1;
  while(size<clubCount) size*=2;
  const byes=size-clubCount;
  const rounds=Math.log2(size);
  const fixtures=new Map();
  for(let round=1;round<=rounds;round++) {
    const count=size/(2**round);
    for(let match=1;match<=count;match++) {
      fixtures.set(`${round}:${match}`,{
        round,match,club_a_id:null,club_b_id:null,status:'scheduled',winner_club_id:null
      });
    }
  }
  for(let match=1;match<=size/2;match++) {
    const f=fixtures.get(`1:${match}`);
    if(match<=byes) {
      f.club_a_id=match;
      f.status='bye';
      f.winner_club_id=match;
    } else {
      const a=2*match-byes-1;
      f.club_a_id=a;
      f.club_b_id=a+1;
    }
  }
  return {size,byes,rounds,fixtures};
}

function propagate(bracket,round,match) {
  const f=bracket.fixtures.get(`${round}:${match}`);
  if(!f || !['played','bye'].includes(f.status) || f.winner_club_id==null) return null;
  const next=bracket.fixtures.get(`${round+1}:${Math.ceil(match/2)}`);
  if(!next) return f.winner_club_id;
  const key=match%2===1?'club_a_id':'club_b_id';
  assert.ok(next[key]===null || next[key]===f.winner_club_id,'advancement must not overwrite another winner');
  next[key]=f.winner_club_id;
  return null;
}

function simulate(clubCount) {
  const bracket=seedBracket(clubCount);
  let champion=null;
  for(let match=1;match<=bracket.size/2;match++) {
    const f=bracket.fixtures.get(`1:${match}`);
    if(f.status==='bye') champion=propagate(bracket,1,match)??champion;
  }
  for(let round=1;round<=bracket.rounds;round++) {
    const count=bracket.size/(2**round);
    for(let match=1;match<=count;match++) {
      const f=bracket.fixtures.get(`${round}:${match}`);
      if(f.status!=='scheduled') continue;
      assert.ok(f.club_a_id!==null && f.club_b_id!==null,
        `fixture ${round}:${match} must receive both feeder winners for ${clubCount} clubs`);
      f.status='played';
      f.winner_club_id=f.club_a_id;
      champion=propagate(bracket,round,match)??champion;
    }
  }
  return {bracket,champion};
}

test('single-elimination bracket seeds every club exactly once for 2..100 clubs',()=>{
  for(let n=2;n<=100;n++) {
    const b=seedBracket(n);
    const seeded=[];
    for(const f of b.fixtures.values()) if(f.round===1) {
      if(f.status==='bye') seeded.push(f.club_a_id);
      else seeded.push(f.club_a_id,f.club_b_id);
    }
    assert.deepEqual(seeded.slice().sort((a,b)=>a-b),Array.from({length:n},(_,i)=>i+1),`bad seed set for ${n} clubs`);
    assert.equal(b.byes,b.size-n);
  }
});

test('byes and played winners advance to the correct side of the next round',()=>{
  for(let n=2;n<=100;n++) {
    const {bracket,champion}=simulate(n);
    assert.ok(champion!==null,`no champion for ${n} clubs`);
    assert.ok(champion>=1&&champion<=n);
    for(let r=1;r<bracket.rounds;r++) {
      const count=bracket.size/(2**(r+1));
      for(let m=1;m<=count;m++) {
        const f=bracket.fixtures.get(`${r+1}:${m}`);
        assert.ok(f.club_a_id!==null&&f.club_b_id!==null,`unfilled fixture ${r+1}:${m} for ${n} clubs`);
      }
    }
  }
});

test('three clubs create one bye and one first-round match feeding the final',()=>{
  const {bracket,champion}=simulate(3);
  assert.equal(bracket.byes,1);
  assert.equal([...bracket.fixtures.values()].filter(f=>f.round===1&&f.status==='bye').length,1);
  assert.equal([...bracket.fixtures.values()].filter(f=>f.round===1&&f.status==='played').length,1);
  assert.ok(champion!==null);
});

test('power-of-two brackets do not create unnecessary byes',()=>{
  for(const n of [2,4,8,16,32,64]) {
    const {bracket,champion}=simulate(n);
    assert.equal(bracket.byes,0);
    assert.ok(champion!==null);
  }
});
