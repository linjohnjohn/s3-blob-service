import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  AWS_REGION: z.string().min(1, "AWS_REGION is required"),
  S3_BUCKET: z.string().min(1, "S3_BUCKET is required"),
  PORT: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : 3000))
    .pipe(z.number().int().positive()),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
  console.error(`Invalid configuration:\n${issues}`);
  process.exit(1);
}

export const config = {
  region: parsed.data.AWS_REGION,
  bucket: parsed.data.S3_BUCKET,
  port: parsed.data.PORT,
} as const;
