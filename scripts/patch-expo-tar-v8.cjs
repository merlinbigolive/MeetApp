const fs = require("node:fs");
const path = require("node:path");

const target = path.resolve(
  __dirname,
  "../node_modules/expo/node_modules/@expo/cli/build/src/utils/npm.js",
);
if (!fs.existsSync(target)) {
  throw new Error("Expected Expo SDK 54 CLI file was not found; refusing to skip the tar v8 compatibility patch.");
}

const source = fs.readFileSync(target, "utf8");
if (source.includes("Readable.toWeb(stream).pipeThrough(new TransformStream")) {
  process.stdout.write("Expo CLI tar v8 compatibility patch already present.\n");
  process.exit(0);
}

const functionPattern = /async function extractNpmTarballAsync\(stream, props\)\s*\{[\s\S]*?\n\}/;
if (!functionPattern.test(source)) {
  throw new Error("Expo CLI tar extraction function changed; inspect the new CLI before updating this patch.");
}

const replacement = `async function extractNpmTarballAsync(stream, props) {
  const { cwd, strip, name, fileList = [], filter } = props;
  const { ensureDirectoryAsync } = require("./dir");
  const { createEntryResolver } = require("./createFileTransform");
  const { extract: tarExtract } = require("tar");
  const { Readable } = require("node:stream");
  const crypto = require("node:crypto");

  await ensureDirectoryAsync(cwd);
  const hash = crypto.createHash(props.checksumAlgorithm ?? "md5");
  const input = Readable.toWeb(stream).pipeThrough(new TransformStream({
    transform(chunk, controller) {
      hash.update(chunk);
      controller.enqueue(chunk);
    },
  }));

  await tarExtract({
    cwd,
    filter,
    onEntry: createEntryResolver(name),
    strip: strip ?? 1,
    input,
  }, fileList.length ? fileList : undefined);

  return hash.digest("hex");
}`;
const patched = source.replace(functionPattern, replacement);
fs.writeFileSync(target, patched);
process.stdout.write("Patched Expo SDK 54 CLI tar extraction for tar v8 stream API.\n");
