const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function patchTarExtractSource(source) {
  if (source.includes('MEEI_TAR8_COMPAT')) return source;

  const blockMatch = source.match(/const transformStream = new [^\\n]*PassThrough[^\\n]*;?/);
  const blockStart = blockMatch ? blockMatch.index : -1;
  if (blockStart === -1) {
    // A newer Expo CLI may already use the tar v8 Web Streams API.
    if (source.includes('input:') && source.includes('Readable.toWeb')) return source;
    throw new Error('Expo CLI tar extraction block was not found; refusing an unverified patch.');
  }

  const digestMarker = 'return hash.digest("hex");';
  const singleQuoteDigestMarker = "return hash.digest('hex');";
  const doubleQuoteDigestAt = source.indexOf(digestMarker, blockStart);
  const singleQuoteDigestAt = source.indexOf(singleQuoteDigestMarker, blockStart);
  const digestAt = doubleQuoteDigestAt === -1
    ? singleQuoteDigestAt
    : singleQuoteDigestAt === -1
      ? doubleQuoteDigestAt
      : Math.min(doubleQuoteDigestAt, singleQuoteDigestAt);
  if (digestAt === -1) {
    throw new Error('Expo CLI tar extraction end marker was not found; refusing an unverified patch.');
  }

  const oldBlock = source.slice(blockStart, digestAt);
  const resolver = oldBlock.match(/onentry:\s*([^\n]+),\s*\n\s*strip:/);
  if (!resolver) {
    throw new Error('Expo CLI entry resolver was not found; refusing an unverified patch.');
  }

  const replacement = `// MEEI_TAR8_COMPAT: tar v8 consumes Web Streams through its input option.
  const input = require("stream").Readable.toWeb(stream).pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        hash.update(chunk);
        controller.enqueue(chunk);
      },
    }),
  );
  return require("tar").extract(
    {
      cwd,
      filter,
      onEntry: ${resolver[1]},
      strip: strip ?? 1,
      input,
    },
    fileList,
  ).then(() => hash.digest("hex"));
  `;

  const digestEnd = digestAt + (source.startsWith(digestMarker, digestAt)
    ? digestMarker.length
    : singleQuoteDigestMarker.length);
  return source.slice(0, blockStart) + replacement + source.slice(digestEnd);
}

function findTarPackageVersion(fromDirectory) {
  let current = path.dirname(require.resolve('tar', { paths: [fromDirectory] }));
  while (current !== path.dirname(current)) {
    const manifestPath = path.join(current, 'package.json');
    if (fs.existsSync(manifestPath)) {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (manifest.name === 'tar') return manifest.version;
    }
    current = path.dirname(current);
  }
  throw new Error('Could not identify the installed tar package version.');
}

function main() {
  const root = process.cwd();
  const candidates = [
    path.join(root, 'node_modules/expo/node_modules/@expo/cli/build/src/utils/npm.js'),
    path.join(root, 'node_modules/@expo/cli/build/src/utils/npm.js'),
  ];
  const cliFile = candidates.find(candidate => fs.existsSync(candidate));
  if (!cliFile) {
    throw new Error('Could not locate the Expo CLI npm extraction module.');
  }

  const tarVersion = findTarPackageVersion(path.dirname(cliFile));
  const tarMajor = Number.parseInt(String(tarVersion).split('.')[0], 10);
  const nodeMajor = Number.parseInt(process.versions.node.split('.')[0], 10);
  if (tarMajor < 8) {
    console.log('Expo CLI tar compatibility patch not needed; installed tar is ' + tarVersion + '.');
    return;
  }
  if (tarMajor !== 8) {
    throw new Error('Unsupported tar major version ' + tarVersion + '; review Expo CLI extraction compatibility.');
  }
  if (nodeMajor < 22) {
    throw new Error('tar v8 requires Node 22 or newer; current Node is ' + process.versions.node + '.');
  }

  const original = fs.readFileSync(cliFile, 'utf8');
  const patched = patchTarExtractSource(original);
  // Parse-check the real installed Expo CLI file before writing it.
  new vm.Script(patched, { filename: cliFile });
  if (patched !== original) {
    fs.writeFileSync(cliFile, patched);
    console.log('Applied and syntax-checked Expo CLI tar v8 Web Streams compatibility patch (tar ' + tarVersion + ').');
  } else {
    console.log('Expo CLI already uses the tar v8-compatible extraction API (tar ' + tarVersion + ').');
  }
}

if (require.main === module) {
  main();
}

module.exports = { patchTarExtractSource };
