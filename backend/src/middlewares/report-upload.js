import multer from "multer";

export const MAX_REPORT_BYTES = 10 * 1024 * 1024; // 10 MB

/*
 * Accepts one file field "file" (PDF, JPG or PNG, up to 10 MB), kept in
 * memory until the service checks its real type and saves it to GridFS.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_REPORT_BYTES, files: 1, fields: 10 },
}).single("file");

/** Wraps multer so its errors become clear 400/413 messages. */
export function reportUpload(request, response, next) {
  upload(request, response, (error) => {
    if (!error) return next();
    const friendly = new Error(
      error.code === "LIMIT_FILE_SIZE"
        ? "The file is too large. The limit is 10 MB."
        : error.code === "LIMIT_UNEXPECTED_FILE"
          ? "Send one file in the field named \"file\"."
          : `Upload failed: ${error.message}`,
    );
    friendly.statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    friendly.errors = [{ field: "file", message: friendly.message }];
    next(friendly);
  });
}
