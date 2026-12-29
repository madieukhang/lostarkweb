import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectBibleChallenge,
  fetchBibleRoster,
  parseBibleRosterHtml,
} from '../functions/lib/raidCheck/bibleRosterParser.js';

const SAMPLE_ROSTER_HTML = `
<!doctype html>
<html>
<head><title>Clauseduk (NA) | lostark.bible</title></head>
<body>
  <h1>Clauseduk <span>NA</span></h1>
  <a href="/character/NA/Clauseduk">
    <div class="text-lg font-semibold">Clauseduk<span>1743.33</span><span>4234.5</span></div>
  </a>
  <script>
    const data = {
      header:{id:101,class:"holyknight",ilvl:1743.33,maxCombatPower:{id:1,score:4234.5},estimatedMaxCombatPower:{id:1,score:4234.5}},
      roster:[
        {id:101,name:"Clauseduk",class:"holyknight",ilvl:1743.33,combatPower:{id:1,score:4234.5},combatPowerIsEstimate:false},
        {id:102,name:"AriaAlt",class:"bard",ilvl:1725.5,combatPower:{id:2,score:3100.25},combatPowerIsEstimate:true},
        {id:103,name:"LowAlt",class:"reaper",ilvl:1680,combatPower:null,combatPowerIsEstimate:false}
      ]
    };
  </script>
</body>
</html>
`;

test('parseBibleRosterHtml merges cards, payload, and header with cid deduplication and descending iLvl', () => {
  const result = parseBibleRosterHtml(SAMPLE_ROSTER_HTML);
  assert.equal(result.characters.length, 3);
  assert.deepEqual(
    result.characters.map((c) => c.charName),
    ['Clauseduk', 'AriaAlt', 'LowAlt'],
  );
  assert.equal(result.characters[0].cid, 101);
  assert.equal(result.characters[0].classId, 'holyknight');
  assert.equal(result.characters[0].className, 'Paladin');
  assert.equal(result.characters[0].role, 'support');
  assert.equal(result.characters[1].combatScore, '≈3100.25');
  assert.equal(result.characters[1].role, 'support');
  assert.equal(result.characters[2].combatScore, '?');
  assert.equal(result.characters[2].role, 'dps');
  assert.equal(result.sourceCounts.cards, 1);
  assert.equal(result.sourceCounts.payload, 3);
  assert.equal(result.sourceCounts.header, 1);
});

test('parseBibleRosterHtml recovers header character when absent from cards and payload', () => {
  const html = `
    <html>
      <head><title>SoloMain (NA) | lostark.bible</title></head>
      <body>
        <script>
          const x = {
            header:{id:555,class:"soul_eater",ilvl:1750,combatPower:{id:9,score:5012.7}},
            roster:[{id:556,name:"OtherAlt",class:"arcana",ilvl:1710,combatPower:null,combatPowerIsEstimate:false}]
          };
        </script>
      </body>
    </html>
  `;
  const result = parseBibleRosterHtml(html);
  assert.equal(result.characters.length, 2);
  assert.equal(result.characters[0].charName, 'SoloMain');
  assert.equal(result.characters[0].cid, 555);
  assert.equal(result.characters[0].classId, 'soul_eater');
  assert.equal(result.characters[1].charName, 'OtherAlt');
});

test('detectBibleChallenge flags cf-mitigated, 429, and Cloudflare interstitial HTML', () => {
  const mitigatedHeaders = new Headers({ 'cf-mitigated': 'challenge' });
  assert.deepEqual(detectBibleChallenge('', 403, mitigatedHeaders), {
    blockedByChallenge: true,
    reason: 'cf_mitigated_challenge',
  });

  assert.deepEqual(detectBibleChallenge('rate limited', 429, new Headers()), {
    blockedByChallenge: true,
    reason: 'http_429_rate_limited',
  });

  assert.deepEqual(
    detectBibleChallenge('<title>Just a moment...</title><script src="/cdn-cgi/challenge-platform/h/b"></script>', 403, new Headers()),
    {
      blockedByChallenge: true,
      reason: 'cloudflare_challenge_page',
    },
  );

  assert.deepEqual(detectBibleChallenge(SAMPLE_ROSTER_HTML, 200, new Headers()), {
    blockedByChallenge: false,
    reason: null,
  });
});

test('fetchBibleRoster handles 200 OK and 403 challenge responses with diagnostics', async () => {
  const okResult = await fetchBibleRoster('Clauseduk', {
    fetchImpl: async () =>
      new Response(SAMPLE_ROSTER_HTML, {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cf-ray': 'abc123-SIN',
        },
      }),
  });
  assert.equal(okResult.ok, true);
  assert.equal(okResult.httpStatus, 200);
  assert.equal(okResult.cfRay, 'abc123-SIN');
  assert.equal(okResult.blockedByChallenge, false);
  assert.equal(okResult.characters.length, 3);

  const blockedResult = await fetchBibleRoster('Clauseduk', {
    fetchImpl: async () =>
      new Response('<title>Just a moment...</title>', {
        status: 403,
        headers: { 'cf-mitigated': 'challenge', 'cf-ray': 'xyz999-SIN' },
      }),
  });
  assert.equal(blockedResult.ok, false);
  assert.equal(blockedResult.httpStatus, 403);
  assert.equal(blockedResult.blockedByChallenge, true);
  assert.equal(blockedResult.challengeReason, 'cf_mitigated_challenge');
  assert.equal(blockedResult.characters.length, 0);
});
