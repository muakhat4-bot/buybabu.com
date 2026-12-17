const DEFAULT_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1531403009284-440f080d1e12?w=500&auto=format&fit=crop&q=80';

/**
 * Sanitizes a product image URL. Converts raw base64 data URIs or oversized
 * strings into lightweight streaming route URLs so multi-MB JSON payloads
 * are never serialized in API responses.
 */
export function formatProductImageUrl(
  rawImage: unknown,
  productId: string,
  index: number = 0
): string {
  if (!rawImage || typeof rawImage !== 'string') {
    return DEFAULT_FALLBACK_IMAGE;
  }
  const trimmed = rawImage.trim();
  if (!trimmed) {
    return DEFAULT_FALLBACK_IMAGE;
  }
  if (trimmed.startsWith('data:image/') || trimmed.length > 500) {
    return `/api/products/image?id=${encodeURIComponent(productId)}&idx=${index}`;
  }
  return trimmed;
}

/**
 * Extracts and sanitizes main + gallery image URLs from a product `images` column.
 */
export function sanitizeProductImages(
  imagesCol: unknown,
  productId: string
): { mainImage: string; gallery: string[]; images: string[] } {
  let rawMain = '';
  let rawGallery: string[] = [];

  if (Array.isArray(imagesCol)) {
    rawMain = typeof imagesCol[0] === 'string' ? imagesCol[0] : '';
    rawGallery = imagesCol.slice(1).filter((x): x is string => typeof x === 'string');
  } else if (typeof imagesCol === 'object' && imagesCol !== null) {
    const obj = imagesCol as { main?: unknown; gallery?: unknown };
    rawMain = typeof obj.main === 'string' ? obj.main : '';
    rawGallery = Array.isArray(obj.gallery)
      ? obj.gallery.filter((x): x is string => typeof x === 'string')
      : [];
  } else if (typeof imagesCol === 'string') {
    rawMain = imagesCol;
  }

  const mainImage = formatProductImageUrl(rawMain, productId, 0);
  const gallery = rawGallery.map((img, idx) =>
    formatProductImageUrl(img, productId, idx + 1)
  );

  return {
    mainImage,
    gallery,
    images: [mainImage, ...gallery],
  };
}
