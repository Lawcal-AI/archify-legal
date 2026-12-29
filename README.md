# Archify Legal

**Turn a case file into maps that show what is proven, what is missing and what is due.** For lawyers and legal teams, in English and in Hebrew, with full right-to-left support.

[עברית](README.he.md)

![Fictional cases: an English case page with its proof matrix, a Hebrew claim map read right to left, and the phone view](docs/images/hero.webp)

Archify Legal is a free skill for Claude Code and other coding agents. You point your agent at the documents. It writes one checked case file, and the compiler draws the case from it: who is who, what happened, what each claim needs, and which document proves it. The result is a folder of web pages that opens offline.

It is an unofficial fork of [Archify](https://github.com/tt-a1i/archify) by tt-a1i, which supplies the diagram engine. Every person, company and document in these pictures is invented.

## What you get

### What is proven, and what is not

Each claim is split into its elements. Each cell shows the page that supports an element, contradicts it, or records an admission. A party's own word is shown as exactly that, and does not count as proof. The status is computed from those citations. Nobody can type "proven".

![Proof matrix with supported, contested, admitted and gap statuses](docs/images/proof.webp)

### One claim at a time

Click an element to see the evidence for it and against it. A gap in your claim is work to do. A gap in the other side's claim is reported as an opening.

![Claim map in dark mode with one contested element selected](docs/images/claim-focus.webp)

### What happened, and who agrees

Events sit on a true time scale. The color shows whether the parties agree, one side alleges it, it is disputed, or a court decided it.

![Case chronology with lanes for employment, the files, the market and the lawsuit](docs/images/chronology.webp)

### Where the case stands

![Procedure map with lanes for each side, the court and joint steps](docs/images/procedure.webp)

### Transactions and projects

The same file format runs work that is not a lawsuit: a deal, an investigation, a regulatory response. It shows tasks, owners, dependencies, blocked work and missing documents.

![Work plan for a fictional data breach response](docs/images/project.webp)

![The same plan as a map of who waits for whom](docs/images/plan.webp)

## Hebrew and right to left

![A fictional Hebrew case: the case page, a claim map and the phone view, all right to left](docs/images/he/hero.webp)

In Archify 3.5.0 a Hebrew diagram still runs left to right, with English controls and a fallback font. Here the drawing, menus, legends, search, exports and keyboard hints all follow the reading direction, and the Hebrew font is included.

![The same Hebrew diagram in Archify and in Archify Legal](docs/images/before-after.webp)

This works for all ten Archify diagram types, not only the legal ones. Set `"locale": "he"` in the diagram's `meta`.

## Install

You need [Node.js](https://nodejs.org) 18 or later.

```bash
npx skills add chen-friedman/archify-legal
```

Or as a Claude Code plugin:

```text
/plugin marketplace add chen-friedman/archify-legal
/plugin install archify-legal@archify-legal
```

It can sit next to the original `archify` skill. The names differ.

Then ask your agent:

> Map the case in this folder. Show me what we still cannot prove.

> תמפה את התיק שבתיקייה הזאת ותראה לי מה חסר לנו.

## Try it without an agent

```bash
git clone --depth 1 https://github.com/chen-friedman/archify-legal
cd archify-legal
node archify/bin/legal.mjs build archify/legal/examples/trade-secrets.en.case.json --out my-case
```

Open `my-case/index.html`. Five fictional examples are in [`archify/legal/examples`](archify/legal/examples):

| File | Language | What it shows |
| --- | --- | --- |
| `trade-secrets.en` | English (US) | A trade secrets lawsuit in federal court, with a counterclaim |
| `lease-dispute.en` | English | A commercial lease dispute, from the tenant's side |
| `data-breach.en` | English (UK) | A data breach response: regulator, customers, insurer and supplier |
| `software-dispute.he` | Hebrew | An unpaid software contract, with a counterclaim for delay |
| `acquisition-project.he` | Hebrew | A company acquisition, from due diligence to closing |

To start your own file:

```bash
node archify/bin/legal.mjs init my.case.json --locale en
node archify/bin/legal.mjs check my.case.json
node archify/bin/legal.mjs build my.case.json --out my-case
```

`check` lists every open point: elements without evidence, facts without a source, documents not in hand, and deadlines nobody has checked. Use `--locale he` for Hebrew. The format is described in [the case file reference](archify/references/legal-case-file.md).

The built folder also holds each map as SVG for a brief or a slide, and `deadlines.ics` for a calendar.

## Confidentiality

- The compiler runs on your computer. The pages load nothing from the network, and there is no tracking.
- **Your agent is a separate matter.** Whatever it reads goes to the company that runs its model. Check your professional duties and that company's terms before you give it privileged documents.
- The built pages contain your case in readable form. Treat the folder like the file itself.

## Limits

- This is a working aid, not legal advice. A map is only as good as the case file. Check every citation against the document.
- It does not calculate deadlines. It shows the dates you enter, and marks each one until a named lawyer confirms it.
- It does not judge the weight of evidence. "Supported" means that a document in hand supports the element and none contradicts it.
- Archify's extra pages for comparing versions, stories and pull requests keep an English frame around a Hebrew diagram.
- The legal headings and labels come in English and Hebrew. You can write the content in any language. Other right-to-left languages get the mirrored layout, but no bundled font.

## Contributing

Bug reports and corrections to the legal terms, in either language, are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, and never attach real case material.

## License and credits

[Apache License 2.0](LICENSE), the same as Archify. Earlier contributions remain under [MIT](LICENSE-MIT). [FORK.md](archify/FORK.md) lists what this fork changed. Archify itself grew from [architecture-diagram-generator](https://github.com/Cocoon-AI/architecture-diagram-generator) by Cocoon AI. The typeface of the legal pages is [Heebo](https://github.com/OdedEzer/heebo), under the SIL Open Font License.

This project is not affiliated with or endorsed by the Archify project.
