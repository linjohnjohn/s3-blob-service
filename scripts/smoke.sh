#!/usr/bin/env bash
# End-to-end smoke test against a running s3-blob-service + real S3 bucket.
#
# Usage: BASE_URL=http://localhost:3000 BUCKET=my-bucket ./scripts/smoke.sh
#        ./scripts/smoke.sh http://localhost:3000 my-bucket
set -euo pipefail

BASE_URL="${1:-${BASE_URL:-http://localhost:3000}}"
BUCKET="${2:-${BUCKET:-}}"

if [[ -z "${BUCKET}" ]]; then
  echo "BUCKET must be set via env or arg 2" >&2
  exit 2
fi

for cmd in curl jq diff mktemp; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "missing required command: $cmd" >&2
    exit 2
  fi
done

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

SRC="$TMP_DIR/source.txt"
DST="$TMP_DIR/roundtrip.txt"
printf 'hello s3 %s\n' "$(date -u +%FT%TZ)" > "$SRC"

echo "==> POST /uploads"
UPLOAD_RESP="$(curl -fsS -X POST "$BASE_URL/uploads" \
  -H 'content-type: application/json' \
  -d '{"filename":"smoke test/file.txt","contentType":"text/plain"}')"
echo "$UPLOAD_RESP" | jq .

KEY="$(echo "$UPLOAD_RESP" | jq -r .key)"
UPLOAD_URL="$(echo "$UPLOAD_RESP" | jq -r .uploadUrl)"
if [[ -z "$KEY" || "$KEY" == "null" ]]; then
  echo "no key in upload response" >&2
  exit 1
fi

echo "==> PUT to presigned URL (key=$KEY)"
curl -fsS -X PUT "$UPLOAD_URL" -H 'content-type: text/plain' --data-binary "@$SRC" >/dev/null

# url-encode the key path-safely; presigned download URL endpoint takes the raw key
ENCODED_KEY="$(jq -rn --arg k "$KEY" '$k|@uri')"
echo "==> GET /downloads/$KEY"
DL_RESP="$(curl -fsS "$BASE_URL/downloads/$ENCODED_KEY")"
echo "$DL_RESP" | jq .

DL_URL="$(echo "$DL_RESP" | jq -r .downloadUrl)"
curl -fsS "$DL_URL" -o "$DST"

if ! diff -q "$SRC" "$DST" >/dev/null; then
  echo "FAIL: downloaded content differs from upload" >&2
  diff "$SRC" "$DST" >&2 || true
  exit 1
fi
echo "  roundtrip content matches"

echo "==> GET /objects?prefix=${KEY%%/*}/"
LIST_RESP="$(curl -fsS "$BASE_URL/objects?prefix=${KEY%%/*}/")"
echo "$LIST_RESP" | jq .
if ! echo "$LIST_RESP" | jq -e --arg k "$KEY" '.objects | map(.key) | index($k) != null' >/dev/null; then
  echo "FAIL: key $KEY not found in /objects listing" >&2
  exit 1
fi
echo "  key present in listing"

echo "==> DELETE /objects/$KEY"
STATUS="$(curl -fsS -o /dev/null -w '%{http_code}' -X DELETE "$BASE_URL/objects/$ENCODED_KEY")"
if [[ "$STATUS" != "204" ]]; then
  echo "FAIL: expected 204 from DELETE, got $STATUS" >&2
  exit 1
fi
echo "  deleted (204)"

echo "OK: smoke test passed (bucket=$BUCKET)"
