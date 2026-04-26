/** Détection du type réel (magic bytes), pas seulement Content-Type. */
async function assertImageMagicBytes(filePath) {
  const { fileTypeFromFile } = await import('file-type');
  const type = await fileTypeFromFile(filePath);
  const allowed = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
  return Boolean(type && allowed.has(type.mime));
}

module.exports = { assertImageMagicBytes };
