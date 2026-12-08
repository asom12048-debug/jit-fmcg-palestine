#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(git rev-parse --show-toplevel)"
SCRIPT="${ROOT}/scripts/premerge-check.sh"
SOURCE_ORIGIN="$(git remote get-url origin)"
CURRENT_BRANCH="$(git branch --show-current)"
TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/jit-premerge-failures.XXXXXX")"
trap 'rm -rf "${TMP_DIR}"' EXIT INT TERM

pass_count=0

expect_failure() {
  local name="$1"
  local expected="$2"
  shift 2
  local output_file="${TMP_DIR}/${name}.log"

  if "$@" >"${output_file}" 2>&1; then
    printf 'ERROR: %s unexpectedly succeeded.\n' "${name}" >&2
    cat "${output_file}" >&2
    exit 1
  fi

  if ! grep -Fq -- "${expected}" "${output_file}"; then
    printf 'ERROR: %s failed without the expected diagnostic: %s\n' "${name}" "${expected}" >&2
    cat "${output_file}" >&2
    exit 1
  fi

  printf 'PASS: %s\n' "${name}"
  pass_count=$((pass_count + 1))
}

make_checkout() {
  local destination="$1"
  git clone --quiet --no-local --branch "${CURRENT_BRANCH}" "${ROOT}" "${destination}"
  git -C "${destination}" remote set-url origin "${SOURCE_ORIGIN}"
  git -C "${destination}" fetch --quiet origin main:refs/remotes/origin/main
}

WRONG_BRANCH_REPO="${TMP_DIR}/wrong-branch"
make_checkout "${WRONG_BRANCH_REPO}"
expect_failure \
  wrong-branch \
  "Expected branch 'definitely-not-current'" \
  env PREMERGE_SMOKE=1 EXPECTED_BRANCH=definitely-not-current bash -c 'cd "$1" && bash "$2"' _ "${WRONG_BRANCH_REPO}" "${SCRIPT}"

DIRTY_REPO="${TMP_DIR}/dirty-tree"
make_checkout "${DIRTY_REPO}"
printf 'intentional dirty state\n' >>"${DIRTY_REPO}/README.md"
expect_failure \
  dirty-tree \
  "Working tree must be clean before verification." \
  env PREMERGE_SMOKE=1 EXPECTED_BRANCH="${CURRENT_BRANCH}" bash -c 'cd "$1" && bash "$2"' _ "${DIRTY_REPO}" "${SCRIPT}"

NODE_REPO="${TMP_DIR}/wrong-node"
make_checkout "${NODE_REPO}"
mkdir -p "${TMP_DIR}/bin"
cat >"${TMP_DIR}/bin/node" <<'NODE'
#!/usr/bin/env bash
if [[ "${1:-}" == "-p" ]]; then
  printf '21\n'
else
  printf 'v21.0.0\n'
fi
NODE
chmod +x "${TMP_DIR}/bin/node"
expect_failure \
  wrong-node-major \
  "Node.js 22 is required; found v21.0.0." \
  env PREMERGE_SMOKE=1 EXPECTED_BRANCH="${CURRENT_BRANCH}" PATH="${TMP_DIR}/bin:${PATH}" bash -c 'cd "$1" && bash "$2"' _ "${NODE_REPO}" "${SCRIPT}"

printf 'SUCCESS: %d pre-merge failure scenarios passed.\n' "${pass_count}"
