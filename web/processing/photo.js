const maxPhotoBytes = 12_000_000;
const maxPhotoPixels = 16_000_000;
const maxWorkingEdge = 2048;

function photoError(message) {
  return Object.assign(new Error(message), { code: 'invalid-photo' });
}

function exifOrientation(bytes, start, end) {
  if (end - start < 8) return 1;
  const byteOrder = bytes.getUint16(start);
  if (byteOrder !== 0x4949 && byteOrder !== 0x4d4d) return 1;
  const littleEndian = byteOrder === 0x4949;
  if (bytes.getUint16(start + 2, littleEndian) !== 42) return 1;
  const directory = start + bytes.getUint32(start + 4, littleEndian);
  if (directory < start + 8 || directory + 2 > end) return 1;
  const entries = bytes.getUint16(directory, littleEndian);
  for (let index = 0; index < entries; index += 1) {
    const entry = directory + 2 + index * 12;
    if (entry + 12 > end) break;
    if (bytes.getUint16(entry, littleEndian) === 0x0112 &&
        bytes.getUint16(entry + 2, littleEndian) === 3 &&
        bytes.getUint32(entry + 4, littleEndian) === 1) {
      const orientation = bytes.getUint16(entry + 8, littleEndian);
      return orientation >= 1 && orientation <= 8 ? orientation : 1;
    }
  }
  return 1;
}

function pngHeader(bytes) {
  if (bytes.byteLength < 33 || bytes.getUint32(8) !== 13 || bytes.getUint32(12) !== 0x49484452) {
    throw photoError('The PNG photo header is damaged.');
  }

  const width = bytes.getUint32(16);
  const height = bytes.getUint32(20);
  let orientation = 1;
  for (let chunk = 33; chunk + 12 <= bytes.byteLength;) {
    const size = bytes.getUint32(chunk);
    const type = bytes.getUint32(chunk + 4);
    const data = chunk + 8;
    if (data + size + 4 > bytes.byteLength || type === 0x49454e44) break; // IEND
    if (type === 0x65584966) { // eXIf
      orientation = exifOrientation(bytes, data, data + size);
      break;
    }
    chunk = data + size + 4;
  }
  return { width, height, orientation, type: 'image/png' };
}

function jpegHeader(bytes) {
  let width = 0;
  let height = 0;
  let orientation = 1;
  for (let cursor = 2; cursor < bytes.byteLength;) {
    if (bytes.getUint8(cursor) !== 255) throw photoError('The JPEG photo header is damaged.');
    while (cursor < bytes.byteLength && bytes.getUint8(cursor) === 255) cursor += 1;
    if (cursor >= bytes.byteLength) break;
    const marker = bytes.getUint8(cursor++);
    if (marker === 0xda || marker === 0xd9) break; // SOS and EOI
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (cursor + 2 > bytes.byteLength) break;

    const length = bytes.getUint16(cursor);
    const end = cursor + length;
    if (length < 2 || end > bytes.byteLength) throw photoError('The JPEG photo header is damaged.');
    const data = cursor + 2;
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame && !width && length >= 8) {
      height = bytes.getUint16(data + 1);
      width = bytes.getUint16(data + 3);
    }
    if (marker === 0xe1 && length >= 16 && bytes.getUint32(data) === 0x45786966 &&
        bytes.getUint16(data + 4) === 0) {
      orientation = exifOrientation(bytes, data + 6, end);
    }
    cursor = end;
  }
  if (!width || !height) throw photoError('The JPEG photo header is damaged.');
  return { width, height, orientation, type: 'image/jpeg' };
}

export async function readPhotoHeader(blob) {
  if (!(blob instanceof Blob) || blob.size === 0) throw photoError('Choose a JPEG or PNG photo.');
  if (blob.size > maxPhotoBytes) throw photoError('Choose a photo of 12 MB or less.');

  const bytes = new DataView(await blob.arrayBuffer());
  const isPng = bytes.byteLength >= 8 && bytes.getUint32(0) === 0x89504e47 &&
    bytes.getUint32(4) === 0x0d0a1a0a;
  const isJpeg = bytes.byteLength >= 2 && bytes.getUint16(0) === 0xffd8;
  if (!isPng && !isJpeg) throw photoError('Choose a JPEG or PNG photo.');

  const { width, height, orientation, type } = isPng ? pngHeader(bytes) : jpegHeader(bytes);
  if (!width || !height) throw photoError('The photo header is damaged.');
  if (width * height > maxPhotoPixels) throw photoError('Choose a photo of 16 megapixels or less.');
  return orientation >= 5 ? { width: height, height: width, type } : { width, height, type };
}

export async function decodePhoto(blob) {
  const { width, height, type } = await readPhotoHeader(blob);
  if (typeof createImageBitmap !== 'function') {
    throw Object.assign(new Error('Photo processing is unavailable in this browser.'), { code: 'processing-unavailable' });
  }

  const scale = maxWorkingEdge / Math.max(width, height);
  const options = { imageOrientation: 'from-image' };
  if (scale < 1) {
    options.resizeWidth = Math.max(1, Math.round(width * scale));
    options.resizeHeight = Math.max(1, Math.round(height * scale));
    options.resizeQuality = 'medium';
  }
  try {
    const source = blob.type === type ? blob : blob.slice(0, blob.size, type);
    return { bitmap: await createImageBitmap(source, options), width, height };
  } catch {
    throw photoError('This photo could not be opened. Try another JPEG or PNG.');
  }
}
