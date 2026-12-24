"""Reads the agent's answer of the Open WebUI dev watch.

Prints the run's figures, never the report. Writes the Google Chat messages to WORK/messages, one
file each in the order to post, and for a regular check the new state to WORK/state.txt. A failed
run exits 1 with its reason in WORK/failure.txt.

Environment: WORK, REPLAY, START, END, END_TIME, BUDGET_USD. WORK/answer-has-token marks an answer
that holds the exact token: only the step that runs the agent knows it.
"""

import json
import os
import re
import sys
from pathlib import Path
from typing import NoReturn

OPEN_WEBUI = 'https://github.com/open-webui/open-webui'
CHAT_LIMIT_BYTES = 32_000
# NOTE: over the limit, these sections are cut in this order: "Reviewed" first, as it matters least
CUT_ORDER = ('Reviewed, no effect on the app', 'Worth checking')
SECTION_RE = re.compile(
    r'^#{2,4}\s+(Breaks|Worth checking|Reviewed, no effect on the app|Reverted|Summary)\b.*$', re.M
)
STOP_REASONS = {
    'error_max_budget_usd': 'the budget of ${budget} was used up',
    'error_during_execution': 'the agent stopped with an error',
}
# NOTE: the shape of a Claude subscription token. An Anthropic API key quoted from Open WebUI's own
# code (`sk-ant-api03-…`) is not one: blocking on `sk-ant-` would stop such reports for good
TOKEN_RE = re.compile(r'sk-ant-oat[0-9]{2}-[A-Za-z0-9_-]{20,}')
NO_BREAKS_RE = re.compile(r'^[\W_]*(?:none|no break)', re.I)
# NOTE: bold text that ends with a colon ("**Checked:**") is a label, not a break title: taken for one,
# a "nothing breaks" answer with a label fails. "Title" ends with a colon too, but names a break
BREAK_TITLE_RE = re.compile(r'^\s*(?:[-*]\s+|\d+\.\s+|#{1,6}\s+)?\*\*(?:Title\b|(?:(?!\*\*).)+(?<!:)\*\*(?!:))')
# NOTE: the fields of a break in the prompt's format, bold or not: a break titled without bold
# ("#### 1. …", "Break 1: …") shows only by them, and without them it is read as "no break".
# "Confidence" is left out: a "nothing breaks" answer states it too, and would fail
BREAK_FIELDS = ('Title', 'Who is affected', 'Where in the app', 'In `?development', 'Draft ticket')
# NOTE: the agent may copy a reported title with typographic quotes: compared as they are, a real
# revert would fail the run
QUOTES = str.maketrans('“”„«»‘’', '"""""\'\'')

work = Path(os.environ['WORK'])
is_replay = os.environ['REPLAY'] == 'true'
start, end = os.environ['START'], os.environ['END']


def main() -> None:
    answer = read_answer()
    print_figures(answer)
    check_finished(answer)

    sections = split_sections(answer['result'])
    if 'Breaks' not in sections:
        fail('the answer has no "Breaks" section')
    breaks = read_entries(sections['Breaks'], 'Server change')
    # NOTE: a break titled in bold or with a break field, but without "Server change", means the agent
    # changed the format: read as "no break", a real one would be lost
    if not breaks and not NO_BREAKS_RE.match(sections['Breaks']) and has_break(sections['Breaks']):
        fail('the "Breaks" section has a break without a "Server change" field')
    reverted = read_reverted(sections.get('Reverted', ''))
    # NOTE: without a title the revert matches nothing in the state, and the message names no break
    if not all(title for title, _ in reverted):
        fail('the "Reverted" section has a "Diff" field without a title above it')
    # NOTE: the prompt asks for the reported title copied exactly. Any other line read as a title (an
    # intro, a "---") would be posted as a revert of a break that was never reported
    reported_keys = {reported_key(line) for line in (work / 'reported-breaks.txt').read_text().splitlines()}
    unreported = [title for title, _ in reverted if title_key(title) not in reported_keys]
    if unreported:
        fail(f'the "Reverted" section names a break that was not reported: {unreported[0][:200]}')

    messages = [reverted_message(title, entry) for title, entry in reverted]
    if breaks:
        messages.insert(0, breaks_message(breaks, sections))
    write_messages(messages)
    print(f'messages={len(messages)} breaks={len(breaks)} reverted={len(reverted)}')

    if not is_replay:
        write_state(breaks, [title for title, _ in reverted])


def read_answer() -> dict:
    exit_code = int((work / 'agent-exit-code').read_text())
    if exit_code == 124:
        fail('the agent did not finish in 20 minutes')
    try:
        text = (work / 'answer.json').read_text()
        answer = json.loads(text)
    except (OSError, ValueError):
        fail(f'the agent exited with code {exit_code} and no answer')
    # NOTE: before anything else reads the answer: moved below, a token in a denied path or in an
    # error's text would reach the public log or the failure message
    if (work / 'answer-has-token').exists() or TOKEN_RE.search(text):
        fail("the agent's answer held a Claude token, so nothing from it is posted")
    return answer


def print_figures(answer: dict) -> None:
    keys = ('total_cost_usd', 'num_turns', 'subtype', 'is_error', 'duration_ms')
    print(one_line(' '.join(f'{key}={answer.get(key)}' for key in keys)))
    for denial in answer.get('permission_denials') or []:
        tool_input = denial.get('tool_input') or {}
        target = tool_input.get('file_path') or tool_input.get('path') or ''
        print(one_line(f"denied: {denial.get('tool_name')} {target} {tool_input.get('pattern') or ''}"))


def check_finished(answer: dict) -> None:
    subtype = answer.get('subtype')
    if subtype != 'success':
        reason = STOP_REASONS.get(subtype, f'the agent stopped: {one_line(str(subtype))[:80]}')
        fail(reason.replace('{budget}', os.environ['BUDGET_USD']))
    if answer.get('is_error'):
        first_line = (str(answer.get('result') or '').strip().splitlines() or [''])[0]
        fail(f'the agent returned an error: {one_line(first_line)[:300]}')


def split_sections(report: str) -> dict[str, str]:
    """The known sections of the answer by name, in its order. Text before the first one is dropped."""
    matches = list(SECTION_RE.finditer(report))
    ends = [match.start() for match in matches[1:]] + [len(report)]
    return {match.group(1): report[match.end():section_end].strip('\n') for match, section_end in zip(matches, ends)}


def read_entries(section: str, anchor: str) -> list[tuple[str, list[str]]]:
    """Entries of a section as (title, lines): one per line of the field `anchor`, titled by the
    nearest unindented line above it ("- **Title** — …" or "**1. …**")."""
    lines = section.splitlines()
    anchors = [index for index, line in enumerate(lines) if field_match(line, anchor)]
    entries = []
    for number, index in enumerate(anchors):
        previous = anchors[number - 1] + 1 if number else 0
        next_anchor = anchors[number + 1] if number + 1 < len(anchors) else len(lines)
        title = next((line for line in reversed(lines[previous:index]) if line.strip() and not line[0].isspace()), '')
        entries.append((clean_title(title), lines[index:next_anchor]))
    return entries


def read_reverted(section: str) -> list[tuple[str, list[str]]]:
    """Reverted breaks as (title, lines), one per "**Diff**". An entry starts at its "**Title**" field
    or, without one, at the nearest line above "**Diff**" that is not a field: a heading or a bold
    line, never a code fence (a line starting with ```). "Commit" is optional: a reversed range has
    no commits."""
    lines = section.splitlines()
    diffs = [index for index, line in enumerate(lines) if field_match(line, 'Diff')]
    starts = []
    for number, diff in enumerate(diffs):
        above = range(diff - 1, diffs[number - 1] if number else -1, -1)
        start = next((index for index in above if field_match(lines[index], 'Title')), None)
        if start is None:
            start = next((index for index in above if is_title_line(lines[index])), diff)
        starts.append(start)
    entries = [lines[start:end] for start, end in zip(starts, [*starts[1:], len(lines)])]
    return [(reverted_title(entry), entry) for entry in entries]


def is_title_line(line: str) -> bool:
    return bool(line.strip()) and not line[0].isspace() and not line.startswith('```') and not any(
        field_match(line, label) for label in ('Title', 'Commit', 'Diff')
    )


def reverted_title(entry: list[str]) -> str:
    if field_match(entry[0], 'Title'):
        return clean_title(field(entry, 'Title'))
    return '' if field_match(entry[0], 'Diff') else clean_title(entry[0])


def has_break(section: str) -> bool:
    return any(BREAK_TITLE_RE.match(line) or is_break_field(line) for line in section.splitlines())


def is_break_field(line: str) -> bool:
    """A field of the break format: bold, or plain at the start of a list item ("- Who is affected: …")."""
    return any(
        field_match(line, label) or re.match(rf'^\s*[-*]\s+{label}[^\s:—–]*\s*[:—–]', line)
        for label in BREAK_FIELDS
    )


def field_match(line: str, label: str) -> re.Match | None:
    return re.match(rf'^\s*(?:[-*]\s+)?\*\*{label}[^*]*\*\*:?\s*[—–:-]?\s*(.*)$', line)


def field(entry: list[str], label: str) -> str:
    """The text of a field, from its line or, when the line holds only the label, the next one."""
    for index, line in enumerate(entry):
        match = field_match(line, label)
        if match:
            text = match.group(1) or next((line for line in entry[index + 1:] if line.strip()), '')
            return one_line(re.sub(r'^\s*[-*]\s+', '', text))
    return ''


def clean_title(line: str) -> str:
    title = re.sub(r'^(?:#+|[-*]|\d+\.)\s+', '', line.strip())
    title = re.sub(r'^\*\*Title:?\*\*:?\s*[—–:-]?\s*', '', title)
    title = re.sub(r'^\*\*(.+?)\*\*\s*[—–:-]\s.*$', r'\1', title)
    title = re.sub(r'^\*\*(.*)\*\*$', r'\1', title)
    return one_line(re.sub(r'^\d+\.\s*', '', title)).replace('|', '/')


def development_status(entry: list[str]) -> str:
    text = re.sub(r'^[\W_]+', '', field(entry, 'In `?development').lower())
    if not text:
        return 'Status in development not stated'
    if text.startswith('already handle'):
        return 'Handled in development'
    if text.startswith('partly'):
        return 'Not handled in development (partly handled)'
    return 'Not handled in development'


def breaks_message(breaks: list[tuple[str, list[str]]], sections: dict[str, str]) -> str:
    count = len(breaks)
    header = '\n'.join(
        [
            f'{prefix()}Open WebUI dev: {count} new break{"s" if count > 1 else ""}',
            f'dev at {end[:10]}, {os.environ["END_TIME"]}: {OPEN_WEBUI}/commit/{end}',
            f'Changes since {start[:10]}: {OPEN_WEBUI}/compare/{start}...{end}',
            (work / 'release-status.txt').read_text().strip(),
            '',
            *(f'{number}. {title} — {development_status(entry)}' for number, (title, entry) in enumerate(breaks, 1)),
        ]
    )
    report = {name: text for name, text in sections.items() if name != 'Reverted'}
    message = compose(header, report)
    for name in CUT_ORDER:
        if len(message.encode()) <= CHAT_LIMIT_BYTES:
            break
        if name in report:
            report[name] = 'Cut: the message was over 32,000 bytes.'
            message = compose(header, report)
    return truncate(message)


def compose(header: str, report: dict[str, str]) -> str:
    body = '\n\n'.join(f'*{name}*\n{text}' for name, text in report.items())
    return f'{header}\n\n{chat_format(body)}'


def chat_format(text: str) -> str:
    """Markdown to Google Chat text, which knows *bold* but not **bold** or headings."""
    text = re.sub(r'^#{1,6}\s+(.+)$', r'*\1*', text, flags=re.M)
    return re.sub(r'\*\*(.+?)\*\*', r'*\1*', text)


def truncate(message: str) -> str:
    if len(message.encode()) <= CHAT_LIMIT_BYTES:
        return message
    note = '\n… cut: the message was over 32,000 bytes.'
    kept = message.encode()[: CHAT_LIMIT_BYTES - len(note.encode())].decode(errors='ignore')
    return kept + note


def reverted_message(title: str, entry: list[str]) -> str:
    commit = re.search(r'\b[0-9a-f]{7,40}\b', field(entry, 'Commit'))
    return f'{prefix()}Open WebUI dev: reverted on dev — {title}\n{OPEN_WEBUI}/commit/{commit[0] if commit else end}'


def write_messages(messages: list[str]) -> None:
    directory = work / 'messages'
    directory.mkdir()
    for number, message in enumerate(messages, 1):
        (directory / f'{number:02}.txt').write_text(message)


def write_state(breaks: list[tuple[str, list[str]]], reverted_titles: list[str]) -> None:
    """The checked revision, then the reported breaks without the reverted ones, then the new ones."""
    reported = (work / 'reported-breaks.txt').read_text().splitlines()
    reverted_keys = {title_key(title) for title in reverted_titles}
    kept = [line for line in reported if reported_key(line) not in reverted_keys]
    added = [f'{title} | {end[:10]} | {field(entry, "Server change")[:300].replace("|", "/")}' for title, entry in breaks]
    (work / 'state.txt').write_text('\n'.join([end, *kept, *added]) + '\n')


def reported_key(line: str) -> str:
    """The title_key of a reported break: its line is "title | commit | server change"."""
    return title_key(line.split(' | ', 1)[0])


def title_key(title: str) -> str:
    """A title as compared with the reported ones: straight quotes, no closing punctuation, one space
    between words, any case."""
    text = ' '.join(title.translate(QUOTES).split())
    return re.sub(r'[\s.,;:!?…]+$', '', text).casefold()


def prefix() -> str:
    return 'Replay: ' if is_replay else ''


def one_line(text: str) -> str:
    """Collapses the text into one line, so that nothing in it starts a workflow command in the log."""
    return ' '.join(text.split())


def fail(reason: str) -> NoReturn:
    (work / 'failure.txt').write_text(reason)
    print(f'failed: {reason}', file=sys.stderr)
    sys.exit(1)


if __name__ == '__main__':
    main()
