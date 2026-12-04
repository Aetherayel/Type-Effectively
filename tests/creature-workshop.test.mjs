import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEMOS, STAT_KEYS } from '../src/data.mjs';
import { generateCompleteBuild } from '../src/engine.mjs';
import { buildCreaturePrompt } from '../src/creature-workshop.mjs';
const b = generateCompleteBuild({mbtiScores:DEMOS.architect.mbti, enneagramScores:DEMOS.architect.enneagram, bigFive:DEMOS.architect.bigfive});
test('default prompt is self-contained, deterministic and does not include raw inputs',()=>{
  const p=buildCreaturePrompt(b);
  assert.equal(p,buildCreaturePrompt(b));
  for(const value of [b.title,b.identity,b.tritype,b.types.join(' / '),b.nature,b.ability.name,b.hiddenAbility,b.heldItem.name,...b.moves.map(m=>m.name),...STAT_KEYS.map(k=>String(b.baseStats[k])),b.report.growth]) assert.ok(p.includes(value),value);
  assert.match(p,/600 BST, before Nature/);
  assert.doesNotMatch(p,/undefined|null|mbtiScores|enneagramScores|bigFive|#build=/);
});
test('optional inspirations and additional direction augment the prompt without changing the build',()=>{
  const before=JSON.stringify(b);
  const p=buildCreaturePrompt(b,{creature:'  musk ox  ',environment:'glacial metal',symbolism:'winter guardian',style:'pixel art',details:'Symmetrical horns'});
  for(const value of ['musk ox','glacial metal','winter guardian','pixel art','Symmetrical horns']) assert.ok(p.includes(value));
  assert.equal(JSON.stringify(b),before);
  assert.equal(buildCreaturePrompt(b,{creature:'   '}),buildCreaturePrompt(b));
});
test('synthetic provenance and optional specialization are retained',()=>{
  const p=buildCreaturePrompt({...b,isSample:true,signatureStrategy:{name:'Example strategy',mechanism:'Example mechanism',insight:'Example insight'}});
  assert.match(p,/random sample \/ synthetic scores/);
  assert.match(p,/Signature strategy: Example strategy/);
  assert.match(p,/Strategy mechanism: Example mechanism/);
  assert.doesNotMatch(buildCreaturePrompt(b),/random sample \/ synthetic scores/);
});
test('workshop appears after training, before relatives, and uses clipboard handler',()=>{
  const app=readFileSync(new URL('../src/app.mjs',import.meta.url),'utf8');
  assert.ok(app.indexOf("renderTrainingPanel(build,$('result-container')")<app.indexOf("renderCreatureWorkshop(build,$('result-container')"));
  assert.ok(app.indexOf("renderCreatureWorkshop(build,$('result-container')")<app.indexOf("renderRelatives(build,$('result-container')"));
  assert.match(app,/onCopy:prompt=>copyText\(prompt,/);
});

test('illustration follows the finalized species, not a separate interpretation of the build',()=>{
  const p=buildCreaturePrompt(b,{style:'Classic pixel-art battle sprite'});
  const deliverable=p.slice(p.indexOf('DELIVERABLE'));
  const identity=deliverable.indexOf('1. Species identity:');
  const design=deliverable.indexOf('2. Design specification:');
  const illustration=deliverable.indexOf('3. Illustration:');
  assert.ok(identity>=0 && identity<design && design<illustration);
  assert.match(deliverable,/Finalize this exact species before generating any illustration/);
  assert.match(deliverable,/finalized species specification as the primary visual source of truth/);
  assert.match(deliverable,/explicitly include the finalized visual description and the chosen art style/);
  assert.match(deliverable,/Do not substitute a different species, rename it, or introduce conflicting anatomical features/);
  assert.match(deliverable,/one complete creature in a natural pose against a simple neutral background/);
  assert.match(deliverable,/Keep the illustration separate from the written species profile/);
  assert.match(deliverable,/Do not include text, statistics, typography, labels, type badges, borders, infographic panels, Pokédex cards/);
  assert.match(deliverable,/additional poses, or unrelated scenery/);
  assert.match(deliverable,/Follow the Art style specified in CREATIVE DIRECTION/);
  assert.match(p,/Art style: Classic pixel-art battle sprite/);
  assert.match(deliverable,/self-contained illustration prompt derived from the finalized species specification instead/);
});

test('written species profile is visibly delivered before image generation',()=>{
  const p=buildCreaturePrompt(b);
  const deliverable=p.slice(p.indexOf('DELIVERABLE'));
  const visible=deliverable.indexOf('Before invoking image generation, present the complete written species identity and finalized design specification visibly to the user as ordinary response text.');
  assert.ok(visible>deliverable.indexOf('2. Design specification:') && visible<deliverable.indexOf('3. Illustration:'));
  assert.match(deliverable,/Do not fulfill the written deliverables solely within image-generation instructions or an image/);
  assert.match(deliverable,/The illustration supplements the written profile; it does not replace it/);
  assert.match(deliverable,/present the complete written profile and that illustration prompt first; do not silently omit the written deliverables/);
});

test('held item informs written personality and strategy but never creature appearance',()=>{
  const p=buildCreaturePrompt(b);
  assert.ok(p.includes(b.heldItem.name));
  assert.match(p,/Held item \(personality flavor and battle mechanics only; not a visual design element\)/);
  assert.match(p,/Use the held item only to inform personality, habits, motivations, and written battle strategy/);
  assert.match(p,/Do not derive anatomy, coloration, markings, or visual motifs from the held item/);
  assert.match(p,/Do not depict it as equipment, clothing, an accessory, a carried object, or part of the creature/);
  assert.match(p,/Depict the creature itself without its held item or item-inspired visual elements/);
});

test('personalized prompt creator is a native disclosure collapsed by default',()=>{
  const source=readFileSync(new URL('../src/creature-workshop.mjs',import.meta.url),'utf8');
  assert.match(source,/<details class="creature-workshop ev-trainer" id="creature-workshop">\s*<summary class="creature-toggle" id="creature-workshop-title">[^\n]*Personalized Prompt Creator[^\n]*Create a prompt to design and illustrate your signature Pokémon using your build\.[^\n]*<\/summary>/);
  assert.match(source,/<\/details>\s*`\);/);
  assert.match(source,/id="copy-creature-prompt"/);
});
