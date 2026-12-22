"""Builds data/reading.json from the text of the teacher's Word file.

Usage: python -X utf8 -I _generator/make_reading.py <path to reading.txt>
reading.txt is the plain-text dump of the .docx (paragraphs one per line, tables between <<TABLE>> marks).
Passage and question wording is taken from the file unchanged; only the question types are set here.
"""
import json
import re
import sys
from pathlib import Path

SRC = Path(sys.argv[1]).read_text(encoding='utf-8').split('\n')
OUT = Path(__file__).resolve().parent.parent / 'data' / 'reading.json'
DOTS = r'\s*…{2,}'


def find(start_text, start=0):
    for i in range(start, len(SRC)):
        if SRC[i].strip().startswith(start_text):
            return i
    raise SystemExit('not found: ' + start_text)


def paragraphs(first, last, lettered):
    out = []
    for line in SRC[first:last]:
        line = line.strip()
        if not line:
            continue
        if lettered:
            letter, text = line.split('\t', 1)
            assert re.fullmatch(r'[A-G]', letter), line
            out.append({'l': letter, 't': text.strip()})
        else:
            out.append({'l': '', 't': line})
    return out


def numbered(first_n, last_n, after):
    """Lines like '7<TAB>statement ……' following the line index `after`."""
    items = []
    i = after
    for n in range(first_n, last_n + 1):
        i = find('%d\t' % n, i)
        text = re.sub(DOTS + r'\s*$', '', SRC[i].split('\t', 1)[1]).strip()
        items.append({'n': n, 't': text})
    return items


def gaps(line):
    s = re.sub(r'\s*(\d+)' + DOTS + r'\s*', r' [[\1]] ', line)
    return re.sub(r'\s+([.;,])', r'\1', s).strip()


def options(first, keys):
    out = {}
    i = first
    for k in keys:
        i = find(k + '\t', i)
        out[k] = SRC[i].split('\t', 1)[1].strip()
    return out


# ---------------------------------------------------------------- passages
p1_at = find('The Problem with Date Labels')
p2_at = find('Bicycles for Everyone')
p3_at = find('Switching Off the News')

p1 = {'n': 1, 'title': SRC[p1_at].strip(), 'sub': '',
      'paras': paragraphs(p1_at + 1, find('Questions 1–6', p1_at), True)}
p2 = {'n': 2, 'title': SRC[p2_at].strip(), 'sub': '',
      'paras': paragraphs(p2_at + 1, find('Questions 14–19', p2_at), True)}
p3 = {'n': 3, 'title': SRC[p3_at].strip(), 'sub': '',
      'paras': paragraphs(p3_at + 1, find('Questions 27–30', p3_at), False)}

# ---------------------------------------------------------------- questions
summary = SRC[find('Two types of date label')].split(' / ', 1)
flow_at = find('Using a docking-station bike')
steps = [gaps(SRC[find('<<TABLE>>', i) + 1]) for i in
         [j for j in range(flow_at, find('Questions 25–26', flow_at)) if SRC[j] == '<<TABLE>>']]

headings_line = SRC[find('List of Headings')]
headings = dict(part.split('\t', 1) for part in headings_line.split(' / ')[1:])

p1['groups'] = [
    {
        'type': 'summary', 'from': 1, 'to': 6, 'head': 'Questions 1–6',
        'instr': ['Complete the summary below.', 'Choose **ONE WORD ONLY** from the passage for each answer.'],
        'title': summary[0].strip(),
        'text': gaps(summary[1]),
    },
    {
        'type': 'tfng', 'from': 7, 'to': 13, 'head': 'Questions 7–13',
        'instr': ['Do the following statements agree with the information given in Reading Passage 1?'],
        'legend': [
            ['TRUE', 'if the statement agrees with the information'],
            ['FALSE', 'if the statement contradicts the information'],
            ['NOT GIVEN', 'if there is no information on this'],
        ],
        'items': numbered(7, 13, p1_at),
    },
]

p2['groups'] = [
    {
        'type': 'box', 'from': 14, 'to': 19, 'head': 'Questions 14–19',
        'instr': [
            'Reading Passage 2 has seven paragraphs, **A–G**.',
            'Choose the correct heading for paragraphs **B–G** from the list of headings below.',
            '**Example:** Paragraph A, answer **vi**.',
        ],
        'boxTitle': 'List of Headings',
        'options': headings,
        'items': numbered(14, 19, p2_at),
    },
    {
        'type': 'flow', 'from': 20, 'to': 24, 'head': 'Questions 20–24',
        'instr': ['Complete the flow-chart below.',
                  'Choose **NO MORE THAN TWO WORDS AND/OR A NUMBER** from the passage for each answer.'],
        'title': SRC[flow_at].strip(),
        'steps': steps,
    },
    {
        'type': 'multi', 'from': 25, 'to': 26, 'head': 'Questions 25–26',
        'instr': ['Choose **TWO** letters, **A–E**.'],
        'prompt': SRC[find('25–26\t')].split('\t', 1)[1].strip(),
        'options': options(find('25–26\t'), 'ABCDE'),
    },
]

mcq = []
for n in range(27, 31):
    at = find('%d\t' % n, p3_at)
    mcq.append({'n': n, 'q': SRC[at].split('\t', 1)[1].strip(), 'options': options(at + 1, 'ABCD')})

p3['groups'] = [
    {
        'type': 'mcq', 'from': 27, 'to': 30, 'head': 'Questions 27–30',
        'instr': ['Choose the correct letter, **A**, **B**, **C** or **D**.'],
        'items': mcq,
    },
    {
        'type': 'box', 'from': 31, 'to': 35, 'head': 'Questions 31–35',
        'instr': [
            'Look at the following statements (Questions 31–35) and the list of people below.',
            'Match each statement with the correct person, **A**, **B** or **C**.',
            '**NB** You may use any letter more than once.',
        ],
        'boxTitle': 'List of People',
        'options': dict(part.split('\t', 1) for part in SRC[find('List of People')].split(' / ')[1:]),
        'items': numbered(31, 35, p3_at),
    },
    {
        'type': 'tfng', 'from': 36, 'to': 40, 'head': 'Questions 36–40',
        'instr': ['Do the following statements agree with the claims of the writer in Reading Passage 3?'],
        'labels': ['YES', 'NO', 'NOT GIVEN'],
        'legend': [
            ['YES', 'if the statement agrees with the claims of the writer'],
            ['NO', 'if the statement contradicts the claims of the writer'],
            ['NOT GIVEN', 'if it is impossible to say what the writer thinks about this'],
        ],
        'items': numbered(36, 40, p3_at),
    },
]

OUT.parent.mkdir(exist_ok=True)
OUT.write_text(json.dumps({'passages': [p1, p2, p3]}, ensure_ascii=False, indent=1), encoding='utf-8')
print('written', OUT)
for p in (p1, p2, p3):
    print(p['n'], p['title'], len(p['paras']), 'paragraphs')
