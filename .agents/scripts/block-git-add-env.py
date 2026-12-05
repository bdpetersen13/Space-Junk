#!/usr/bin/env python3
"""Antigravity PreToolUse hook: hard-block `git add` targeting .env files."""

import json
import os
import re
import shlex
import sys

SEPARATORS = {";", "&&", "||", "|", "&", "\n"}
SAFE_ENV_TEMPLATES = {".env.example", ".env.sample", ".env.template"}
GIT_OPTS_WITH_VALUE = {
    "-C",
    "-c",
    "--git-dir",
    "--work-tree",
    "--namespace",
    "--super-prefix",
    "--config-env",
    "--exec-path",
}
GIT_ADD_OPTS_WITH_VALUE = {"--pathspec-from-file", "--chmod"}


def is_secret_env_target(arg: str) -> bool:
    cleaned = arg.strip().rstrip("/")
    if not cleaned:
        return False
    base = os.path.basename(cleaned)
    if base in SAFE_ENV_TEMPLATES:
        return False
    return (
        base == ".env"
        or base.startswith(".env.")
        or base.startswith(".env*")
        or base.startswith(".env?")
        or base == ".envrc"
    )


def segment_blocks_env(tokens: list[str]) -> bool:
    idx = 0
    while idx < len(tokens):
        tok = tokens[idx]
        if tok in {"(", ")"}:
            idx += 1
            continue
        if re.match(r"^[A-Za-z_][A-Za-z0-9_]*=.*", tok):
            idx += 1
            continue
        if tok in {"env", "command", "sudo"}:
            idx += 1
            continue
        break

    if idx >= len(tokens):
        return False

    exe = os.path.basename(tokens[idx])
    if exe != "git":
        return False
    idx += 1

    # Walk git global options before the subcommand
    while idx < len(tokens) and tokens[idx].startswith("-"):
        opt = tokens[idx]
        idx += 1
        if opt in GIT_OPTS_WITH_VALUE and idx < len(tokens):
            idx += 1

    if idx >= len(tokens) or tokens[idx] != "add":
        return False
    idx += 1

    # Inspect `git add` arguments
    after_double_dash = False
    while idx < len(tokens):
        arg = tokens[idx]
        idx += 1
        if not after_double_dash:
            if arg == "--":
                after_double_dash = True
                continue
            if arg in GIT_ADD_OPTS_WITH_VALUE:
                if idx < len(tokens):
                    idx += 1
                continue
            if arg.startswith("-"):
                continue
        if is_secret_env_target(arg):
            return True

    return False


def command_stages_env(command: str) -> bool:
    if not command or "git" not in command or "add" not in command:
        return False

    try:
        lexer = shlex.shlex(command, posix=True, punctuation_chars=True)
        lexer.whitespace_split = False
        tokens = list(lexer)
    except ValueError:
        return bool(
            re.search(
                r"\bgit\b[^;&|\n]*\badd\b[^;&|\n]*(?:^|[\s/\"'])\.env(?:\b|\.|[*?]|rc\b)",
                command,
            )
        )

    segment: list[str] = []
    for tok in tokens:
        if tok in SEPARATORS:
            if segment and segment_blocks_env(segment):
                return True
            segment = []
        else:
            segment.append(tok)

    return bool(segment and segment_blocks_env(segment))


def main() -> int:
    try:
        payload = json.load(sys.stdin)
    except Exception:
        print(json.dumps({"decision": "allow"}))
        return 0

    tool_call = payload.get("toolCall") or {}
    args = tool_call.get("args") or {}
    command = args.get("CommandLine") or args.get("command") or ""

    if isinstance(command, str) and command_stages_env(command):
        print(
            json.dumps(
                {
                    "decision": "deny",
                    "reason": (
                        "Blocked: staging .env files with `git add` is forbidden "
                        "to keep secrets (such as the NASA API key) out of the repo."
                    ),
                }
            )
        )
        return 0

    print(json.dumps({"decision": "allow"}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
