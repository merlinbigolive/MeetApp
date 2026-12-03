const test = require('node:test');
const assert = require('node:assert/strict');
const { patchTarExtractSource } = require('../scripts/patch-expo-tar8');

const legacyExpoCliSource = `
async function extractNpmTarballAsync(stream, props) {
  const { cwd, strip, name, fileList = [], filter } = props;
  await ensureDirectoryAsync(cwd);
  const hash = crypto.createHash(props.checksumAlgorithm ?? "md5");
  const transformStream = new (_stream().PassThrough)();
  transformStream.on("data", (chunk) => {
    hash.update(chunk);
  });
  await pipeline(
    stream,
    transformStream,
    tarExtract(
      {
        cwd,
        filter,
        onentry: (0, _createFileTransform.createEntryResolver)(name),
        strip: strip ?? 1,
      },
      fileList
    )
  );
  return hash.digest("hex");
}
`;

test('adapts Expo CLI tar extraction to tar v8 Web Streams without dropping hash or filters', () => {
  const patched = patchTarExtractSource(legacyExpoCliSource);
  assert.match(patched, /Readable\.toWeb\(stream\)/);
  assert.match(patched, /new TransformStream/);
  assert.match(patched, /hash\.update\(chunk\)/);
  assert.match(patched, /onEntry: \(0, _createFileTransform\.createEntryResolver\)\(name\)/);
  assert.match(patched, /input,/);
  assert.match(patched, /filter,/);
  assert.match(patched, /fileList,/);
  assert.match(patched, /\.then\(\(\) => hash\.digest\("hex"\)\)/);
  assert.doesNotMatch(patched, /await pipeline\(/);
  assert.doesNotThrow(() => new Function(patched), 'patched Expo CLI source must remain valid JavaScript');
});

test('tar v8 compatibility patch is idempotent', () => {
  const once = patchTarExtractSource(legacyExpoCliSource);
  assert.equal(patchTarExtractSource(once), once);
});

test('fails closed when the Expo CLI extraction implementation differs', () => {
  assert.throws(
    () => patchTarExtractSource('async function unrelated() {}'),
    /refusing an unverified patch/,
  );
});

test('does not consume a later checksum function when patching the first extractor', () => {
  const source = legacyExpoCliSource + '\\nfunction laterChecksum() { return hash.digest("hex"); }\\n';
  const patched = patchTarExtractSource(source);
  assert.match(patched, /function laterChecksum\\(\\) \\{ return hash\\.digest\\("hex"\\); \\}/);
});
