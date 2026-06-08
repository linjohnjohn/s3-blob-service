import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config } from "./config.js";

export const UPLOAD_TTL_SECONDS = 900;
export const DOWNLOAD_TTL_SECONDS = 300;

const client = new S3Client({ region: config.region });

export interface UploadUrl {
  key: string;
  uploadUrl: string;
  expiresIn: number;
}

export interface DownloadUrl {
  key: string;
  downloadUrl: string;
  expiresIn: number;
}

export interface ObjectSummary {
  key: string;
  size: number;
  lastModified: string;
}

export async function getUploadUrl(key: string, contentType: string): Promise<UploadUrl> {
  const cmd = new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    ContentType: contentType,
  });
  const uploadUrl = await getSignedUrl(client, cmd, { expiresIn: UPLOAD_TTL_SECONDS });
  return { key, uploadUrl, expiresIn: UPLOAD_TTL_SECONDS };
}

export async function objectExists(key: string): Promise<boolean> {
  try {
    await client.send(new HeadObjectCommand({ Bucket: config.bucket, Key: key }));
    return true;
  } catch (err) {
    if (isNotFound(err)) return false;
    throw err;
  }
}

export async function getDownloadUrl(key: string): Promise<DownloadUrl> {
  const cmd = new GetObjectCommand({ Bucket: config.bucket, Key: key });
  const downloadUrl = await getSignedUrl(client, cmd, { expiresIn: DOWNLOAD_TTL_SECONDS });
  return { key, downloadUrl, expiresIn: DOWNLOAD_TTL_SECONDS };
}

export async function listObjects(prefix: string | undefined, limit: number): Promise<ObjectSummary[]> {
  const out = await client.send(
    new ListObjectsV2Command({
      Bucket: config.bucket,
      Prefix: prefix,
      MaxKeys: limit,
    }),
  );
  return (out.Contents ?? [])
    .filter((o): o is { Key: string; Size: number; LastModified: Date } =>
      typeof o.Key === "string" && typeof o.Size === "number" && o.LastModified instanceof Date,
    )
    .map((o) => ({
      key: o.Key,
      size: o.Size,
      lastModified: o.LastModified.toISOString(),
    }));
}

export async function deleteObject(key: string): Promise<void> {
  await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }));
}

function isNotFound(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
  return e.name === "NotFound" || e.$metadata?.httpStatusCode === 404;
}
