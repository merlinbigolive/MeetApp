const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
const editor = readFileSync(join(__dirname, '..', 'src', 'profile-v6-kit', 'components', 'MEEiEditProfileModalV6.tsx'), 'utf8');

test('v6 edit sheet uses real MEEi profile media and existing save handlers', () => {
  assert.ok(app.includes("import { MEEiEditProfileModalV6, MEEiProfileV6EditFormStyles as v6EditForm }"));
  assert.ok(app.includes('<MEEiEditProfileModalV6'));
  assert.ok(app.includes('saving={savingProfile}'));
  assert.ok(app.includes('avatar={avatar}'));
  assert.ok(app.includes('covers={covers}'));
  assert.ok(app.includes('onSave={() => { void saveProfile(); }}'));
  assert.ok(app.includes('style={v6EditForm.input}'));
  assert.ok(!app.includes('style={[s.input, v6EditForm.input]}'));
  assert.ok(app.includes("onPickAvatar={() => { void chooseMedia('avatar'); }}"));
  assert.ok(app.includes("onPickCover={index => { void chooseMedia('cover', index); }}"));
  assert.ok(app.includes("void removeMedia('cover', index)"));
});

test('v6 editor has no demo preset dependency and keeps the approved three-cover limit', () => {
  assert.ok(editor.includes('covers.slice(0, 3)'));
  assert.ok(editor.includes('onPickAvatar'));
  assert.ok(editor.includes('onPickCover'));
  assert.ok(editor.includes('onRemoveCover'));
  assert.ok(!editor.includes('COVER_PRESETS'));
  assert.ok(!editor.includes('AVATAR_PRESETS'));
  assert.ok(!editor.includes('verified'));
});
