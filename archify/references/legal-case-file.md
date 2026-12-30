# The case file

One JSON file, `*.case.json`, holds the whole case. `node <skill>/bin/legal.mjs schema` prints the
full schema. The examples in `legal/examples/` are complete and fictional.

| Section | Holds | Feeds |
|---|---|---|
| `meta` | Title, court, file number, stage, `as_of`, `client`, `locale` | Page header, days left |
| `parties` | People and bodies, each with a `side`: `ours`, `theirs`, `neutral`, `third` | Who is who |
| `relations` | Links between parties: `contract`, `claim`, `money`, `representation`, `control`, `other` | Who is who |
| `documents` | Exhibits. `status` is `held`, `requested` or `missing` | Matrix, document list |
| `events` | Dated facts with `status` and `sources` | Chronology |
| `claims` | Claims with `elements`; each element lists `evidence` | Proof maps, matrix |
| `procedure` | Steps by `actor`, with `status` and `after` | Where the case stands |
| `deadlines` | Dates with `basis` and `confirmed_by` | Deadline list, calendar file |
| `tasks` | Work by `stream`, with dates and `after` | Work plan |

`kind` is `dispute` or `project`. Both can use every section. A project page opens on its plan, a
dispute page on its proof.

## How proof status is computed

| Status | When |
|---|---|
| Admitted | `admitted` cites a document in hand where the other side accepts the element |
| Supported | A document in hand supports it and none contradicts it |
| Contested | Documents in hand point both ways |
| Contradicted | Documents in hand only speak against it |
| Asserted only | The only backing is a party's own statement, marked `"effect": "asserts"` |
| Gap | No document in hand speaks to it |

`effect` on each piece of evidence is `supports` (the default), `contradicts` or `asserts`. Use
`asserts` for a pleading or a letter in which a party states its own position, under the element that
position would prove. The same letter under an element it denies is `contradicts`. So the other side's
letter saying "we paid" is `asserts` under their element "the price was paid" and `contradicts` under
your element "the price was not paid".

A letter that is itself the act, such as a notice, supports that it was written. Whether it was sent or
received is a separate element, and needs proof of delivery or a reply that refers to it.

A party's admission against its own interest goes in `admitted`; do not repeat it under `evidence`,
because it is drawn there already.

A document that is `requested` or `missing` never counts. When a claim is brought by a party on
the side `theirs`, a gap is reported as an opening for the client, not as something to fix.

## Writing it well

- Keep titles short: three to six words for a party, element or step. Put the reasoning in `note`.
- Give each `event` a `short` title of up to four words if the full one is a sentence. The drawn
  timeline uses `short`; the table uses `title`.
- Use two to five `track` names for the chronology, such as Contract, Delivery, Payment, Proceedings.
- Split a claim into what must actually be proven. If two parties could disagree about half of an
  element, it is two elements.
- Model the other side's defence as a claim with `"kind": "defence"`, brought by them. It then reads
  as a defence and not as a counterclaim.
- Leave `burden` out unless the user or a document says who must prove the element.
- A filing, or a letter whose sending nobody disputes, is an `agreed` event. What it says is not.
- When a third party's record differs from a party's account, use `disputed`, cite both and explain in `detail`.
- Add a `claim` relation between the parties if the map of who is who should show the lawsuit.
- Keep document titles under about 30 characters, or the maps cut them. The table shows them in full.
- Give a deadline its `basis` in words or its `sources`, not the same order twice.
- Put a hearing in `procedure`. Repeat it in `deadlines` only if something must be done by that day.
- If a date has passed and no document shows the outcome, leave the item open. The page then says so.
- An event needs a full date. Put an undated fact in the `note` of the element it matters to.
- A sum that no document splits between claims goes in `meta.subtitle`, not in a claim's `amount`.
- If a document in hand is incomplete or looks altered, say so in its `note` and list the missing
  part as its own document with `status: missing`.
- Add `tasks` only from the user's plan. Suggest further steps in your reply.
- A party with no `relations` is left off the map of who is who.
- Write `at` the way a reader would look it up: `עמ׳ 14`, `סעיף 6.1`, `para. 12`, `00:14:20`.
- `procedure` follows list order. Use `after` where a step branches or waits for another one.
- Keep one language per file. Names and quotations stay in their original language.

## What the check reports

Errors stop the build: an unknown field, an id that points nowhere, a repeated id, an impossible
date, a loop in the steps or tasks.

Open points are listed on the page, most serious first:

- **High**: an element with no evidence, one that only its own side asserts, one that documents only contradict (`Contradicted`), a claim with no elements, an event with no source,
  reliance on a document not in hand, a deadline that has passed or that nobody checked.
- **Opening**: an element of the other side's claim that nothing in hand supports beyond their own word, or that
  documents contradict.
- **Medium**: an element of the other side's claim that documents do support, documents that point both ways, a step
  whose date has passed, a missing document, a citation with no page, a claim or deadline with no
  legal basis, an allegation with no author, a late task.
- **Low**: a document still on request, a document nobody cites, a document with no date, a task with no owner.

`--strict` makes `check` and `build` exit 1 while a high point is open. `--json` prints the same
findings for another program.

## What the build writes

```
index.html          the case page, self-contained
<map>.html          one interactive page per map
images/             each map as SVG, light and dark
data/               the diagram JSON behind each map
deadlines.ics       open deadlines from `as_of` on, for a calendar
case-report.json    statuses and findings
```

Send the whole folder when sharing, so that links keep working. A build replaces only a folder an
earlier build made.
