/**
 * Shrinks a photo in the browser before upload, to save the member's data
 * bundle. Drawing to a canvas also drops the file's hidden details, such as
 * GPS location. The server re-encodes it again either way. If the browser
 * can't read the file (some HEIC photos), it is sent as it is and the server
 * explains what to do.
 */
const MAX_EDGE = 1600;

export async function shrinkPhoto(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.85),
    );
    if (!blob) return file;
    return new File([blob], "photo.webp", { type: blob.type });
  } catch {
    return file;
  }
}
