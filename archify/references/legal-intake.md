# From documents to a case file

Work in this order. Each pass leans on the one before it.

1. **Documents.** List every document first, with its date, who produced it and its exhibit mark.
   Mark `held` only for what you opened and could read. A scan you could not read is `requested`,
   with a note that it needs text recognition.
2. **Parties.** Take names and roles from the pleadings or the contract header. Ask which party is
   the client if the file does not make it plain, because it decides what counts as a gap.
   If nobody can answer, assume the party whose papers these are, and say so first in your reply.
3. **Events.** One event per fact, with the page it comes from. When two documents disagree about a
   date or a fact, record one event as `disputed` and cite both.
4. **Claims and elements.** Take the claims from the pleadings. If they are not in the folder, list the
   statement of claim as `missing`, propose claims from the letters and contract, and say that you did. Propose the elements and tell the
   user that you did; the lawyer decides what must be proven.
5. **Evidence.** For every element, look for support and then look again for what contradicts it.
6. **Procedure and deadlines.** Copy from orders and protocols. Do not derive a date.

Read each cited page again before the final build. A wrong page number costs the reader's trust in
every other one.

## From a `.casebase/` folder

A `.casebase/` folder holds Markdown analysis made earlier. Use it as a guide to the documents, not
as a source: cite the underlying document it names, never the Markdown file.

| File | Section |
|---|---|
| `DOCUMENTS.md` | `documents` |
| `PARTIES.md` | `parties`, `relations` |
| `TIMELINE.md` | `events` |
| `CLAIMS.md` | `claims` and `elements` |
| `EVIDENCE.md` | `evidence` under each element |
| `GAPS.md` | Elements with an empty `evidence` list, documents with `status: missing` |
| `RISKS.md` | `note` fields and contradicting evidence |
| `DEADLINES.md` | `deadlines`, always without `confirmed_by` |
| `PRIVACY_FLAGS.md` | What to leave out: identity numbers, bank and medical details |

## Large files

For more than about forty events or twelve documents per claim, keep everything in the case file
and let the tables carry it. If the timeline becomes crowded, keep the turning points in `events`
and move routine correspondence into one event that cites several documents.
