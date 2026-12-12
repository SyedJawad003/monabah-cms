const blobImagePattern =
  /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:png|jpg|webp))$/i;

export function blobFilename(url: string) {
  return blobImagePattern.exec(url)?.[1] ?? null;
}

export function isPublicBlobImageUrl(url: string) {
  return blobFilename(url) !== null;
}
