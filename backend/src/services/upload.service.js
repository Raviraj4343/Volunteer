/**
 * services/upload.service.js — sends image buffers to Cloudinary and deletes old ones.
 *
 * Connects to: config/cloudinary.js, middlewares/upload.js (gives us req.file.buffer).
 * Used by: controllers/upload.controller.js (and mission.service when a cover is replaced).
 */
import { cloudinary } from "../config/cloudinary.js";

export function uploadImageBuffer(buffer, { folder = "volunteer/missions" } = {}) {
  // upload_stream uses a callback, so wrap it in a Promise.
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        // Shrink huge photos and let Cloudinary pick the best format/quality.
        transformation: [{ width: 1600, crop: "limit", quality: "auto", fetch_format: "auto" }],
      },
      (error, result) => (error ? reject(error) : resolve({ url: result.secure_url, publicId: result.public_id }))
    );
    stream.end(buffer);
  });
}

export async function deleteImage(publicId) {
  if (!publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    // An orphaned image costs a little storage; it shouldn't fail the request.
    console.error("Cloudinary delete failed:", err.message);
  }
}

/** Images a user uploads live in "volunteer/<userId>/…" (see upload.controller.js). */
export function isOwnUpload(image, userId) {
  return Boolean(
    image?.publicId?.startsWith(`volunteer/${userId}/`) &&
      image.url?.startsWith(`https://res.cloudinary.com/${cloudinary.config().cloud_name}/`)
  );
}
