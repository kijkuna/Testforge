const MAX_ENTRIES = 300;
const MAX_UNCOMPRESSED_SIZE = 30 * 1024 * 1024;
const decoder = new TextDecoder('utf-8', { fatal: true });

function readU16(view, offset) {
  return view.getUint16(offset, true);
}

function readU32(view, offset) {
  return view.getUint32(offset, true);
}

function findEndRecord(view) {
  const minimum = Math.max(0, view.byteLength - 65_557);
  for (let offset = view.byteLength - 22; offset >= minimum; offset -= 1) {
    if (readU32(view, offset) !== 0x06054b50) continue;
    const commentLength = readU16(view, offset + 20);
    if (offset + 22 + commentLength === view.byteLength) return offset;
  }
  throw new Error('The archive directory is missing or damaged.');
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    crc ^= bytes[index];
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function inflateRaw(bytes, expectedSize) {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('This browser cannot unpack compressed ZIP entries. Try a browser with DecompressionStream support or use an archive created with ZIP Store compression.');
  }
  let stream;
  try {
    stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  } catch {
    throw new Error('This browser does not support the ZIP compression method used by this archive.');
  }
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > expectedSize) {
      await reader.cancel().catch(() => {});
      throw new Error('A ZIP entry expands beyond its declared unpacked size.');
    }
    chunks.push(value);
  }
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

function validateArchivePath(path) {
  const normalised = path.replace(/\\/g, '/');
  if (!normalised || normalised.startsWith('/') || /^[a-z]:/i.test(normalised)) return false;
  const parts = normalised.split('/');
  if (normalised.endsWith('/')) parts.pop();
  return parts.length > 0 && parts.every((part) => part && part !== '.' && part !== '..');
}

export async function readZip(input) {
  const buffer = input instanceof ArrayBuffer ? input : await input.arrayBuffer();
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const endOffset = findEndRecord(view);
  const diskNumber = readU16(view, endOffset + 4);
  const centralDisk = readU16(view, endOffset + 6);
  const diskEntries = readU16(view, endOffset + 8);
  const totalEntries = readU16(view, endOffset + 10);
  const centralSize = readU32(view, endOffset + 12);
  const centralOffset = readU32(view, endOffset + 16);

  if (diskNumber !== 0 || centralDisk !== 0 || diskEntries !== totalEntries) {
    throw new Error('Multi-disk ZIP archives are not supported.');
  }
  if (totalEntries > MAX_ENTRIES) throw new Error(`The archive contains too many entries (maximum ${MAX_ENTRIES}).`);
  if (centralOffset + centralSize > endOffset) throw new Error('The archive directory points outside the file.');

  const files = new Map();
  let offset = centralOffset;
  const centralEnd = centralOffset + centralSize;
  let totalSize = 0;

  for (let index = 0; index < totalEntries; index += 1) {
    if (offset + 46 > centralEnd || readU32(view, offset) !== 0x02014b50) {
      throw new Error('The archive directory contains an invalid entry.');
    }
    const flags = readU16(view, offset + 8);
    const method = readU16(view, offset + 10);
    const expectedCrc = readU32(view, offset + 16);
    const compressedSize = readU32(view, offset + 20);
    const uncompressedSize = readU32(view, offset + 24);
    const nameLength = readU16(view, offset + 28);
    const extraLength = readU16(view, offset + 30);
    const commentLength = readU16(view, offset + 32);
    const startDisk = readU16(view, offset + 34);
    const localOffset = readU32(view, offset + 42);
    const nameStart = offset + 46;
    const nextEntry = nameStart + nameLength + extraLength + commentLength;
    if (nextEntry > centralEnd) throw new Error('The archive directory entry is truncated.');
    const nameBytes = bytes.subarray(nameStart, nameStart + nameLength);
    let name;
    try {
      name = decoder.decode(nameBytes);
    } catch {
      throw new Error('An archive entry has an invalid UTF-8 filename.');
    }

    offset = nextEntry;
    if (startDisk !== 0) throw new Error(`Multi-disk ZIP entries are not supported (${name}).`);
    if (flags & 0x2041) throw new Error(`Encrypted ZIP entries are not supported (${name}).`);
    if (!validateArchivePath(name)) throw new Error(`Unsafe path in archive: ${name}`);
    if (name.endsWith('/')) continue;
    if (files.has(name)) throw new Error(`Duplicate archive path: ${name}`);
    totalSize += uncompressedSize;
    if (totalSize > MAX_UNCOMPRESSED_SIZE) throw new Error('The unpacked archive is larger than 30 MB.');

    if (localOffset + 30 > centralOffset || readU32(view, localOffset) !== 0x04034b50) {
      throw new Error(`Invalid local file header: ${name}`);
    }
    const localFlags = readU16(view, localOffset + 6);
    const localMethod = readU16(view, localOffset + 8);
    const localNameLength = readU16(view, localOffset + 26);
    const localExtraLength = readU16(view, localOffset + 28);
    const localNameStart = localOffset + 30;
    const dataStart = localNameStart + localNameLength + localExtraLength;
    if (dataStart > centralOffset || dataStart + compressedSize > centralOffset) {
      throw new Error(`Compressed data is truncated or overlaps the archive directory (${name}).`);
    }
    if (localFlags !== flags || localMethod !== method) {
      throw new Error(`Local and central ZIP headers do not match (${name}).`);
    }
    let localName;
    try {
      localName = decoder.decode(bytes.subarray(localNameStart, localNameStart + localNameLength));
    } catch {
      throw new Error(`The local ZIP filename is not valid UTF-8 (${name}).`);
    }
    if (localName !== name) throw new Error(`Local and central ZIP filenames do not match (${name}).`);
    const compressed = bytes.subarray(dataStart, dataStart + compressedSize);
    let content;
    if (method === 0) content = compressed.slice();
    else if (method === 8) content = await inflateRaw(compressed, uncompressedSize);
    else throw new Error(`Unsupported ZIP compression method ${method} in ${name}.`);

    if (content.length !== uncompressedSize) throw new Error(`Unpacked size mismatch in ${name}.`);
    if (crc32(content) !== expectedCrc) throw new Error(`Checksum mismatch in ${name}.`);
    files.set(name, content);
  }

  if (offset !== centralEnd) throw new Error('The archive directory size does not match its entries.');
  return files;
}

export function decodeZipText(files, path) {
  const file = files.get(path);
  if (!file) throw new Error(`Required file "${path}" is missing.`);
  try {
    return decoder.decode(file);
  } catch {
    throw new Error(`File "${path}" is not valid UTF-8 text.`);
  }
}

// ZIP Store keeps already compressed images intact. All sizes are bounded by the import limits.
export function writeZip(entries) {
  const local = [], directory = [], encoder = new TextEncoder();
  let offset = 0, directorySize = 0, total = 0;
  if (entries.size > MAX_ENTRIES) throw new Error('Too many archive entries.');
  for (const [path, bytes] of entries) {
    const name = encoder.encode(path);
    total += bytes.length;
    if (!validateArchivePath(path) || name.length > 65535 || total > MAX_UNCOMPRESSED_SIZE)
      throw new Error('Invalid archive path or size.');
    const header = new DataView(new ArrayBuffer(30));
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(6, 0x800, true); // UTF-8
    header.setUint16(12, 33, true); // 1980-01-01
    header.setUint32(14, crc32(bytes), true);
    header.setUint32(18, bytes.length, true);
    header.setUint32(22, bytes.length, true);
    header.setUint16(26, name.length, true);
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    new Uint8Array(central.buffer, 6).set(new Uint8Array(header.buffer, 4));
    central.setUint32(42, offset, true);
    local.push(header, name, bytes);
    directory.push(central, name);
    offset += 30 + name.length + bytes.length;
    directorySize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.size, true);
  end.setUint16(10, entries.size, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...local, ...directory, end], {type:'application/zip'});
}
