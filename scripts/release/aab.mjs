#!/usr/bin/env node
// Reads package, versionCode and versionName from an Android App Bundle. A bundle keeps its manifest
// as aapt2's protobuf XmlNode (Resources.proto), which aapt2 dump can't open inside an .aab, so this
// decodes the few fields it needs instead of pulling in bundletool.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

function* fields(buf) {
  let i = 0;
  const varint = () => {
    let value = 0n;
    for (let shift = 0n; ; shift += 7n) {
      const byte = buf[i++];
      value |= BigInt(byte & 0x7f) << shift;
      if (byte < 0x80) return value;
    }
  };
  while (i < buf.length) {
    const tag = Number(varint());
    const field = tag >> 3;
    switch (tag & 7) {
      case 0:
        yield { field, value: varint() };
        break;
      case 1:
        i += 8;
        break;
      case 2: {
        const length = Number(varint());
        yield { field, bytes: buf.subarray(i, i + length) };
        i += length;
        break;
      }
      case 5:
        i += 4;
        break;
      default:
        throw new Error(`unsupported protobuf wire type ${tag & 7}`);
    }
  }
}

const text = (bytes) => Buffer.from(bytes).toString('utf8');

function compiledInt(item) {
  for (const { field, bytes } of fields(item)) {
    if (field !== 7) continue;
    for (const prim of fields(bytes)) {
      if (prim.field === 6 || prim.field === 7) return String(BigInt.asIntN(32, prim.value));
    }
  }
  return undefined;
}

function attribute(bytes) {
  const attr = { name: '', value: '' };
  for (const { field, bytes: b } of fields(bytes)) {
    if (field === 2) attr.name = text(b);
    else if (field === 3) attr.value = text(b);
    else if (field === 6 && !attr.value) attr.value = compiledInt(b) ?? '';
  }
  return attr;
}

export function parseManifest(buf) {
  const node = [...fields(buf)].find((f) => f.field === 1);
  if (!node) throw new Error('manifest has no root element');
  const attrs = {};
  let name = '';
  for (const { field, bytes } of fields(node.bytes)) {
    if (field === 3) name = text(bytes);
    else if (field === 4) {
      const attr = attribute(bytes);
      attrs[attr.name] = attr.value;
    }
  }
  if (name !== 'manifest') throw new Error(`manifest root is <${name}>, not <manifest>`);
  return { package: attrs.package, versionCode: attrs.versionCode, versionName: attrs.versionName };
}

export function readAabManifest(aab) {
  const buf = execFileSync('unzip', ['-p', aab, 'base/manifest/AndroidManifest.xml'], {
    maxBuffer: 16 * 1024 * 1024,
  });
  if (!buf.length) throw new Error(`${aab} has no base/manifest/AndroidManifest.xml`);
  return parseManifest(buf);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const aab = process.argv[2];
  if (!aab) {
    console.error('usage: aab.mjs <app.aab>');
    process.exit(2);
  }
  console.log(JSON.stringify(readAabManifest(aab)));
}
