const assert = require('node:assert/strict');
const test = require('node:test');
const { catalog, matchingGuides, deviceFamilies } = require('../dist/catalog');
const { extendedGuides } = require('../dist/extendedGuides');
const guidance = require('../../frontend/src/utils/stepGuidance.json');

test('each guide step has a matching visual label and Hinglish narration', () => {
  for (const [id, guide] of Object.entries(catalog)) {
    assert.equal(guidance[id]?.length, guide.steps.length, id);
    for (const step of guide.steps) {
      const [label, narration] = guidance[id][step.stepIndex - 1];
      assert.ok(label?.trim() && narration?.trim() && narration !== step.stepTitle, id);
    }
  }
});

test('every added family and scan alias selects its own complete checklist', () => {
  assert.equal(new Set(deviceFamilies).size, deviceFamilies.length);
  for (const [family, aliases] of extendedGuides) {
    for (const name of [family, ...aliases.split(',')]) {
      const [id, fallback] = matchingGuides(name, 'Other electronics');
      const guide = catalog[id];
      assert.equal(guide.deviceType, family, name);
      assert.equal(fallback, 'general_check');
      assert.deepEqual(guide.steps.map(step => step.stepIndex), [1, 2, 3]);
      assert.ok(guide.steps.every(step => step.stepTitle.trim()));
    }
  }
});

test('uses scan type for unnamed devices and reserves model guides for exact matches', () => {
  assert.equal(catalog[matchingGuides('Unbranded', '3D printer')[0]].deviceType, '3D printer');
  assert.equal(catalog[matchingGuides('Apple TV 4K', 'Display')[0]].deviceType, 'Streaming player');
  assert.equal(matchingGuides('Samsung Galaxy S21', 'Phone')[0], 'broken_charging_port');
  assert.equal(matchingGuides('Samsung Galaxy S21 FE', 'Phone')[0], 'phone_charge');
  assert.deepEqual(matchingGuides('Unrecognized', 'Other electronics'), ['general_check']);
});
