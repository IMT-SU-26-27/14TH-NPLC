// Upload limits, shared by the browser (early feedback) and the server (the check that counts: it reads the file
// back from Cloudinary, so a changed limit in the browser changes nothing).
export const PAYMENT_PROOF_MAX_BYTES = 5 * 1024 * 1024;
// As Cloudinary reports them: a .jpeg upload comes back as "jpg".
export const PAYMENT_PROOF_FORMATS_ALLOWED = ["jpg", "png", "webp", "pdf"] as const;

export const QRIS_MAX_BYTES = 5 * 1024 * 1024;
export const QRIS_FORMATS_ALLOWED = ["jpg", "png", "webp"] as const;

// CP test case files (.txt). A value longer than TEST_CASE_INLINE_MAX_CHARS never travels in the problem form's own
// request (1 MB server action limit): it goes to Cloudinary as a file and the server reads it back.
export const TEST_CASE_FILE_MAX_BYTES = 2_000_000;
export const TEST_CASE_INLINE_MAX_CHARS = 20_000;
// Images and diagrams in CP problem statements.
export const PROBLEM_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const PROBLEM_IMAGE_FORMATS_ALLOWED = ["jpg", "png", "webp"] as const;
