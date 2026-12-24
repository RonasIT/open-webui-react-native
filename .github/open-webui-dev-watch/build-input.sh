#!/usr/bin/env bash
# Writes the agent's input of the Open WebUI dev watch to stdout, or nothing when the server's Python
# code is the same at START and END. The diff is START..END as given: a reversed range is a revert.
# The release status for the message goes to RELEASE_STATUS_FILE, two lines.
#
# usage: build-input.sh OPEN_WEBUI_GIT_DIR START END REPORTED_BREAKS_FILE RELEASE_STATUS_FILE
set -euo pipefail

repo=$1 start=$2 end=$3 reported_breaks_file=$4 release_status_file=$5

# NOTE: without `:(glob)` git reads `**` as `*` and silently drops config.py, main.py and env.py
python_code=':(glob)backend/open_webui/**/*.py'
release_tag='^v[0-9]+\.[0-9]+\.[0-9]+$'

git() { command git -C "$repo" "$@"; }

release_date() { TZ=UTC git log -1 --format=%cd --date='format-local:%Y-%m-%d %H:%M UTC' "$1"; }

first_release_with() { grep -m1 -E "$release_tag" <<< "$(git tag --list 'v*' --sort=v:refname --contains "$1")" || true; }

if git diff --quiet "$start" "$end" -- "$python_code"; then
  exit 0
fi

latest_release=$(grep -m1 -E "$release_tag" <<< "$(git tag --list 'v*' --sort=-v:refname)")
latest_release="$latest_release ($(release_date "$latest_release"))"

commit_count=0 released_count=0 release_lines="" releases=""
for commit in $(git log --format=%h "$start..$end" -- "$python_code"); do
  commit_count=$((commit_count + 1))
  release=$(first_release_with "$commit")
  if [ -n "$release" ]; then
    released_count=$((released_count + 1))
    release="$release ($(release_date "$release"))"
    releases+="$release"$'\n'
  else
    release="no release"
  fi
  release_lines+="$commit in $release"$'\n'
done

if [ "$commit_count" -eq 0 ]; then
  released="no commits in this range"
elif [ "$released_count" -eq 0 ]; then
  released="none of the $commit_count commits"
else
  released="$released_count of $commit_count commits, in $(sed '/^$/d' <<< "$releases" | sort -uV | paste -sd ',' - | sed 's/,/, /g')"
fi

printf 'Latest release: %s\nAlready in a release: %s\n' "$latest_release" "$released" > "$release_status_file"

cat <<EOF
## 1. Latest released version of Open WebUI

$latest_release

## 2. dev revisions

START: $start
END:   $end

## 3. Commits START..END -- '$python_code'

\`\`\`
$(git log --format='%h %cI %s' "$start..$end" -- "$python_code")
\`\`\`

## 4. git diff START..END -- '$python_code'

\`\`\`diff
$(git diff "$start" "$end" -- "$python_code")
\`\`\`

## 5. Release status

Already in a release: $released

$(printf '%s' "$release_lines")

## 6. Reported breaks

$(if [ -s "$reported_breaks_file" ]; then cat "$reported_breaks_file"; else echo "None."; fi)
EOF
