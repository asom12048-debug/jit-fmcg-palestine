#!/usr/bin/env sh
set -eu

REGISTRY="${NPM_REGISTRY:-https://registry.npmjs.org/}"
CACHE_DIR="${DOCKER_CACHE_DIR:-.buildx-cache}"
NEXT_CACHE_DIR="${CACHE_DIR}-new"

rm -rf "${NEXT_CACHE_DIR}"
docker buildx build \
  --load \
  --progress=plain \
  --build-arg "NPM_REGISTRY=${REGISTRY}" \
  --cache-from "type=local,src=${CACHE_DIR}" \
  --cache-to "type=local,dest=${NEXT_CACHE_DIR},mode=max" \
  -t jit-fmcg-palestine:latest \
  -f Dockerfile .

rm -rf "${CACHE_DIR}"
mv "${NEXT_CACHE_DIR}" "${CACHE_DIR}"
