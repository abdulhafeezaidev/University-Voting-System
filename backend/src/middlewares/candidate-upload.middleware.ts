import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";

import os from "os";

const resolveUploadDirectory = () => {
  const preferred =
    process.env.VERCEL === "1"
      ? path.join(os.tmpdir(), "uploads", "candidates")
      : path.resolve(process.cwd(), "uploads", "candidates");

  try {
    fs.mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), "uploads", "candidates");
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
};

const uploadDirectory = resolveUploadDirectory();

const allowedTypes: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp"
};

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, uploadDirectory);
  },

  filename: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();

    callback(null, `${randomUUID()}${extension}`);
  }
});

const fileFilter: multer.Options["fileFilter"] = (
  _req,
  file,
  callback
) => {
  const extension = path.extname(file.originalname).toLowerCase();
  const expectedMime = allowedTypes[extension];

  if (!expectedMime || file.mimetype !== expectedMime) {
    return callback(
      new Error("Only JPG, JPEG, PNG and WebP images are allowed")
    );
  }

  callback(null, true);
};

export const candidateImageUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1
  }
});
