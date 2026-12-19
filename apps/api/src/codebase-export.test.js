const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Writable } = require('node:stream');
const zlib = require('node:zlib');
const {
  shouldExcludePath,
  collectExportFiles,
  streamZipArchive,
  buildArchiveFilename
} = require('./codebase-export');

function readAndVerifyZip(zipBuf) {
  let eocdOffset = -1;
  for (let i = zipBuf.length - 22; i >= Math.max(0, zipBuf.length - 65557); i -= 1) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  assert.notEqual(eocdOffset, -1, 'Missing ZIP End of Central Directory record');

  const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  const entries = new Map();

  let pos = cdOffset;
  for (let n = 0; n < totalEntries; n += 1) {
    assert.equal(zipBuf.readUInt32LE(pos), 0x02014b50, 'Invalid Central Directory header');
    const method = zipBuf.readUInt16LE(pos + 10);
    const expectedCrc = zipBuf.readUInt32LE(pos + 16);
    const compSize = zipBuf.readUInt32LE(pos + 20);
    const uncompSize = zipBuf.readUInt32LE(pos + 24);
    const nameLen = zipBuf.readUInt16LE(pos + 28);
    const extraLen = zipBuf.readUInt16LE(pos + 30);
    const commentLen = zipBuf.readUInt16LE(pos + 32);
    const localOffset = zipBuf.readUInt32LE(pos + 42);
    const name = zipBuf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
    pos += 46 + nameLen + extraLen + commentLen;

    assert.equal(zipBuf.readUInt32LE(localOffset), 0x04034b50, `Invalid local header for ${name}`);
    const localNameLen = zipBuf.readUInt16LE(localOffset + 26);
    const localExtraLen = zipBuf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const raw = zipBuf.subarray(dataStart, dataStart + compSize);
    const content = method === 8 ? zlib.inflateRawSync(raw) : raw;

    assert.equal(content.length, uncompSize, `Size mismatch for ${name}`);
    assert.equal(zlib.crc32(content) >>> 0, expectedCrc, `CRC32 mismatch for ${name}`);
    entries.set(name, content);
  }
  return entries;
}

test('shouldExcludePath blocks secrets, dependencies, protected data, and huge dumps while keeping source and skills', () => {
  assert.equal(shouldExcludePath('.env'), true);
  assert.equal(shouldExcludePath('.env.local'), true);
  assert.equal(shouldExcludePath('apps/api/.env.production'), true);
  assert.equal(shouldExcludePath('private.pem'), true);
  assert.equal(shouldExcludePath('service-account-key.json'), true);
  assert.equal(shouldExcludePath('node_modules/express/index.js'), true);
  assert.equal(shouldExcludePath('.git/HEAD'), true);
  assert.equal(shouldExcludePath('packages/chess-core/data', { isDirectory: true }), true);
  assert.equal(shouldExcludePath('packages/chess-core/data/games.pgn'), true);
  assert.equal(shouldExcludePath('OpenChessCoach/1qschool1-collection/file.json'), true);
  assert.equal(shouldExcludePath('public/assets/aistudio/blob.json'), true);
  assert.equal(shouldExcludePath('apps/web/dist/index.html'), true);
  assert.equal(shouldExcludePath('../escape.txt'), true);

  assert.equal(shouldExcludePath('.env.example'), false);
  assert.equal(shouldExcludePath('package.json'), false);
  assert.equal(shouldExcludePath('apps/web/src/main.jsx'), false);
  assert.equal(shouldExcludePath('apps/api/src/server.js'), false);
  assert.equal(shouldExcludePath('.agents/skills/emil-design-eng/SKILL.md'), false);
  assert.equal(shouldExcludePath('.claude/skills/impeccable/SKILL.md'), false);
  assert.equal(shouldExcludePath('DESIGN.md'), false);
});

test('collectExportFiles skips symlinks and excluded files, and streamZipArchive writes a valid ZIP archive', async () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'occ-zip-test-'));
  const outsideFile = path.join(os.tmpdir(), `occ-outside-${Date.now()}.txt`);
  fs.writeFileSync(outsideFile, 'secret outside content');

  try {
    fs.mkdirSync(path.join(tempRoot, 'apps', 'web'), { recursive: true });
    fs.mkdirSync(path.join(tempRoot, 'node_modules', 'pkg'), { recursive: true });
    fs.mkdirSync(path.join(tempRoot, 'packages', 'chess-core', 'data'), { recursive: true });

    fs.writeFileSync(path.join(tempRoot, 'package.json'), '{"name":"demo"}\n');
    fs.writeFileSync(path.join(tempRoot, '.env'), 'SECRET=topsecret\n');
    fs.writeFileSync(path.join(tempRoot, '.env.example'), 'SECRET=\n');
    fs.writeFileSync(path.join(tempRoot, 'apps', 'web', 'café.txt'), 'Hello OpenChessCoach! '.repeat(40));
    fs.writeFileSync(path.join(tempRoot, 'node_modules', 'pkg', 'index.js'), 'module.exports = 1;');
    fs.writeFileSync(path.join(tempRoot, 'packages', 'chess-core', 'data', 'blocked.txt'), 'blocked');
    fs.symlinkSync(outsideFile, path.join(tempRoot, 'escape-link.txt'));

    const manifest = await collectExportFiles(tempRoot);
    const relPaths = manifest.files.map((f) => f.relPath).sort();
    assert.deepEqual(relPaths, ['.env.example', 'apps/web/café.txt', 'package.json']);
    assert.equal(manifest.fileCount, 3);

    const chunks = [];
    const sink = new Writable({
      write(chunk, _enc, cb) {
        chunks.push(Buffer.from(chunk));
        cb();
      }
    });

    const result = await streamZipArchive(manifest.files, sink);
    assert.equal(result.aborted, false);
    assert.equal(result.writtenFiles, 3);

    const zipBuf = Buffer.concat(chunks);
    const entries = readAndVerifyZip(zipBuf);
    assert.deepEqual([...entries.keys()].sort(), [
      'openchesscoach/.env.example',
      'openchesscoach/apps/web/café.txt',
      'openchesscoach/package.json'
    ]);
    assert.equal(
      entries.get('openchesscoach/apps/web/café.txt').toString('utf8'),
      'Hello OpenChessCoach! '.repeat(40)
    );
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
    fs.rmSync(outsideFile, { force: true });
  }
});

test('buildArchiveFilename formats deterministic dated filename', () => {
  const name = buildArchiveFilename(new Date('2026-12-02T18:00:00Z'));
  assert.equal(name, 'openchesscoach-codebase-2026-12-02.zip');
});
