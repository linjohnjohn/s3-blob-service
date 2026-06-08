# s3-blob-service

A tiny Express service that brokers presigned S3 URLs. Clients ask the service for a short-lived URL and then PUT/GET the bytes directly against S3 — keeping the app server out of the data path while still controlling key naming, listing, and deletion.

## Prereqs

- Node 20+
- AWS credentials available via the default chain (env vars, `AWS_PROFILE`, IMDS, etc.) — the service does not read `AWS_ACCESS_KEY_ID` itself
- An S3 bucket with CORS allowing `PUT` and `GET` from your client origin

## Setup

```bash
npm install
cp .env.example .env   # then edit AWS_REGION and S3_BUCKET
```

## Run

```bash
npm run dev      # tsx watch, dev loop
npm run build    # tsc -> dist/
npm start        # node dist/index.js
npm run typecheck
```

Optional: `AWS_PROFILE=my-profile npm run dev` to pick a named profile.

## Endpoints

| Method | Path                        | Notes                                                 |
|--------|-----------------------------|-------------------------------------------------------|
| GET    | `/health`                   | `{ ok: true }`                                        |
| POST   | `/uploads`                  | body `{ filename, contentType }` -> presigned PUT     |
| GET    | `/downloads/:key`           | `:key` may contain `/`; 404 if missing                |
| GET    | `/objects?prefix=&limit=`   | `limit` default 100, max 1000                         |
| DELETE | `/objects/:key`             | 204                                                   |

## Example flow

```bash
# 1. Get an upload URL.
curl -sX POST http://localhost:3000/uploads \
  -H 'content-type: application/json' \
  -d '{"filename":"report.pdf","contentType":"application/pdf"}'
# -> { "key":"<uuid>/report.pdf", "uploadUrl":"https://...", "expiresIn":900 }

# 2. PUT the bytes directly to S3.
curl -X PUT "<uploadUrl>" -H 'content-type: application/pdf' --data-binary @report.pdf

# 3. Get a download URL, then GET it.
curl -s http://localhost:3000/downloads/<uuid>/report.pdf
curl -o out.pdf "<downloadUrl>"
```

End-to-end smoke test (requires a running server + real bucket):

```bash
BASE_URL=http://localhost:3000 BUCKET=your-bucket-name ./scripts/smoke.sh
```

## Bucket CORS

Apply something like this on the bucket so browsers can hit the presigned URLs:

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://your.app"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

## Out of scope

This is a playground. Real-world deployments would also need:

- AuthN/AuthZ on the service endpoints (anyone can mint URLs right now)
- Rate limiting / quota
- Multipart upload for objects > 5 GB
- Virus / content scanning before download URLs are issued
- Audit logging of who minted which key
- Server-side encryption + KMS key policy enforcement
- Integration tests beyond `smoke.sh`
