export async function inspectPhoto(blob, readHeader, decode) {
  try {
    await readHeader(blob);
    return await decode(blob);
  } catch {
    throw Object.assign(new Error('Choose a readable JPEG or PNG up to 12 MB and 16 megapixels.'), {
      code: 'invalid-photo',
    });
  }
}

export async function decodeBrowserPhoto(blob) {
  const src = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    return { src, width: image.naturalWidth, height: image.naturalHeight };
  } catch (error) {
    URL.revokeObjectURL(src);
    throw error;
  }
}
