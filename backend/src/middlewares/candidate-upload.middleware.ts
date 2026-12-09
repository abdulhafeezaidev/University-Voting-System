import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";

const uploadDirectory = path.resolve(
  process.cwd(),
  "uploads",
  "candidates"
);

fs.mkdirSync(uploadDirectory, { recursive: true });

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
