export function isUsableImage(image) {
  return (
    typeof image === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)
  );
}

export function hasUsableImages(images) {
  return Array.isArray(images) && images.length === 3 && images.every(isUsableImage);
}
