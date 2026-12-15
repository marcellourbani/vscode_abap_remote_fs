# Decision Models: Jev and Laya

A decision model does not write an explanation or generate code. It answers a structured
question about text with probabilities that software can use directly.

ABAP FS supports two of them, and they speak the same protocol:

- **Jev**, a hosted service from TypeSafe AI.
- **Laya**, an open-source model you run yourself.

Both are optional, and nothing calls either one unless you choose to. Each provides a
playground where you can try it with your own text, files, and ABAP objects. You can also
turn on [Jev or Laya for object search, find usages, and source search](#use-jev-or-laya-in-copilot-tools), which is off by
default.

## Choose an engine

| | Jev | Laya |
| --- | --- | --- |
| Setup | An API key | Install and keep a local server running |
| Where your text goes | To TypeSafe | Nowhere; it stays on your machine |
| Cost | Billed by TypeSafe per request | Free |
| Speed | Fast | A second or more per question without a GPU |
| Answer quality | Stronger, including questions with many options | Weaker out of the box |

If you only want to try the idea, Jev takes minutes and gives better answers. If your
organization will not allow SAP source code to leave the network, Laya is the option that
can work at all.

Configuring both is supported. Each gets its own command and its own panel, so you can keep
both open and compare answers on the same state.

!!! tip "Not sure yet?"
    Run **ABAP FS: About Jev and Laya** from the Command Palette. It summarizes both, shows
    which are configured, and gives the exact commands to enable each. It is always
    available, even when neither engine is configured.

## Set up Jev

You need your own TypeSafe API key, in the `TYPESAFE_API_KEY` environment variable.

=== "PowerShell"

    ```powershell
    $env:TYPESAFE_API_KEY = "your-key"
    ```

=== "macOS or Linux"

    ```bash
    export TYPESAFE_API_KEY="your-key"
    ```

Set `TYPESAFE_BASE_URL` as well if TypeSafe has given you a different endpoint. It is
optional and the hosted API is used when it is unset.

!!! warning "Data is sent to TypeSafe"
    The state, question, options or criteria, selected model, and attachment contents are
    sent to TypeSafe when you select **Ask Jev**. Do not submit SAP source code or other
    private data unless your organization permits sending it to TypeSafe.

## Set up Laya

Laya runs as a local HTTP server that speaks the same protocol as Jev. ABAP FS only talks to
it; installing and running it is yours to manage.

Install it and start the server:

```bash
pip install "laya[serve]"
laya-serve
```

The first start downloads model weights, so allow a few minutes.

!!! warning "The server binds every interface by default"
    `laya-serve` listens on port 8000 and, unless you tell it otherwise, binds `0.0.0.0`,
    which reaches it from anywhere that can route to your machine. Set `LAYA_HOST` to
    `127.0.0.1` before starting it if only VS Code on the same machine needs it.

Then point ABAP FS at it:

=== "PowerShell"

    ```powershell
    $env:LAYA_BASE_URL = "http://127.0.0.1:8000"
    ```

=== "macOS or Linux"

    ```bash
    export LAYA_BASE_URL="http://127.0.0.1:8000"
    ```

If you protect the server with a bearer token, set `LAYA_API_KEY` to the same value.
Otherwise leave it unset.

`LAYA_BASE_URL` is deliberately separate from `TYPESAFE_BASE_URL`, so pointing one engine
somewhere else never redirects the other.

!!! info "Laya is weaker out of the box"
    Its authors describe it as a base to fine-tune rather than something to trust
    unmodified. Expect noticeably worse answers on yes-or-no questions and on questions with
    more than about twenty options. Describing your options and criteria carefully matters
    more here than it does with Jev.

## Restart VS Code

Environment variables are read when VS Code starts. After setting one, close every VS Code
window and start it again from the configured environment, or the command will stay hidden.
The variable names are case-sensitive on macOS and Linux.

## Open a playground

Open the Command Palette (`Ctrl+Shift+P`) and run one of:

**ABAP FS: Ask Jev**

**ABAP FS: Ask Laya**

Each command appears only when its engine is configured. Neither playground requires a SAP
connection unless you want to attach an ABAP object.

## Ask a question

1. Enter the **State** the model should evaluate. Any text is accepted, including JSON text.
2. Choose a **Question type**.
3. Write one focused **Question** about the state.
4. Define the available options or criteria.
5. Optionally set a model, change the timeout, or set a token budget.
6. Select **Ask Jev** or **Ask Laya**.

Leave **Model** empty to accept the default. Jev then uses TypeSafe's current `jev-latest`
model. Laya routes to a checkpoint based on the language it detects, which you can override
by naming `english`, `multilingual`, or `typed-decisions`.

### Token budget (Laya only)

Laya reads only as much of the state as its token budget allows and silently drops the
rest, so the panel offers a **Token budget** field.

Leave it empty to accept the checkpoint default, which is the fastest option and enough for
a short state. Raise it, up to 8192, when the answer reports that the state was truncated.
A larger budget reads more of a long state and takes longer.

Jev sizes its own context and has no equivalent field.

## Choose the right question type

### Choice

Use Choice when the model should select one option from a defined set.

For example, given an ABAP object description, you could ask which category fits best and
provide `business`, `technical`, and `generated` as options. Option descriptions are
optional but useful when a short label is ambiguous.

The result shows:

- The option that was chosen
- The confidence in that choice
- The probability assigned to every option

Confidence and the selected option's probability are related but not identical. Confidence
summarizes how strongly the complete distribution favors one option.

### Noul

Use Noul for a yes-or-no judgment.

For example: _"Do these two classes behave differently?"_

The model returns the probability that the answer is **Yes**. The playground displays the
more likely answer as **leans Yes** or **leans No**, together with its probability. Noul
does not have a separate confidence value.

### Score

Use Score to measure degree along ordered, clearly described levels. Do not use it for a
simple yes-or-no question.

For example, to judge how different two classes are, define:

0. No meaningful difference
1. Small non-behavioral differences
2. Significant behavioral differences

The model returns a weighted position across the levels, so the score can be fractional. If
the level probabilities are 86% for level 0, 10% for level 1, and 4% for level 2, the result
is:

```text
0 × 0.86 + 1 × 0.10 + 2 × 0.04 = 0.18
```

The playground displays this as **scored 0.18 / 2**. It also shows distribution confidence,
which indicates how concentrated the probabilities are across the levels.

## Attach files and ABAP objects

Place the cursor where the attachment should appear in the State field, then select:

- **Add file** to choose a local text file.
- **Add ABAP object** to choose a connected SAP system, search for an object, and attach
  its source.

The playground inserts a placeholder into the State field. The placeholder is replaced with
the attachment content only when the request is sent. Each attachment displays its
character count, along with an approximate expanded-state character count.

## Request limits

Jev limits tokens rather than characters, so ABAP FS does not reject a Jev request based on
character count alone. Around 80,000 expanded characters may exceed the context limit, but
the actual token count depends on the content and question. If TypeSafe rejects an oversized
request, reduce the state or attach a smaller section.

Laya publishes exact limits, and ABAP FS refuses a request that breaks one before sending
it:

- 50,000 characters of state, measured on the serialized text
- 64 questions in one request
- 100 options in one Choice question
- 32 levels in one Score question
- 512 options and score levels added up across all questions

A request must also have a state; Laya rejects an empty one.

## Read the result

The default result view shows the selected answer, probabilities, confidence where
available, model version, and token usage.

When the model did not read the whole state, the result says so and reports how many tokens
were dropped. Raise the token budget or shorten the state before trusting that answer.

Select **Show raw output** to inspect the complete structured response in a popup. This is
useful when you need exact values beyond the visual summary.

## If an engine is unavailable

The playground reports a clear message when:

- The credential is missing or rejected, naming the variable to check
- The engine cannot be reached, which for Laya usually means the local server is not running
- The request times out or is rate-limited
- The state exceeds the engine's limit

Both engines are optional. These failures do not affect SAP connections or other ABAP FS
features.

## Use Jev or Laya in Copilot tools

Three tools that Copilot uses can ask Jev or Laya to keep only the results that fit what
Copilot is looking for, so Copilot reads a short list instead of every result. Each is off by
default and is turned on separately.

| Feature | Tool | What is judged |
| --- | --- | --- |
| `search` | `abapfs_search_objects` | Each candidate object's name, type, and description |
| `findUsages` | `abapfs_find_usages` | The source snippet of each reference |
| `searchSource` | `abapfs_search_object_source` | Each matched line with its surrounding lines |

In each case the SAP system finds the candidates first: ADT matches the name pattern, finds the
references, or the text search finds the matching lines. The engine then judges each candidate
against the `intent` Copilot supplied. The sections below describe object search in detail;
[find usages and source search](#find-usages-and-source-search) work the same way with the
differences noted there.

### Turn it on

1. Set up [Jev](#set-up-jev) or [Laya](#set-up-laya) and restart VS Code, as described above.
2. Open Settings and search for **System One**.
3. Under **Abapfs › System One: Features**, set `search`, `findUsages`, or `searchSource` to `jev`
   or `laya`. `Off` makes no model requests.
4. Optionally change the matching row under **Abapfs › System One: Cutoffs**.

```json
{
  "abapfs.systemOne.features": { "search": "jev", "findUsages": "jev", "searchSource": "Off" },
  "abapfs.systemOne.cutoffs": { "search": 0.5, "findUsages": 0.5, "searchSource": 0.5 }
}
```

Both settings are tables with one row per feature. Selecting an engine that is not configured
does not break the tool; it simply returns its normal results.

### When it runs

The engine is called only when all of these are true:

- An engine is selected for the feature.
- Copilot passed a non-blank `intent`. Copilot leaves it blank when it already knows what it
  wants.
- For object search, the search is not an exact name lookup. A pattern without wildcards that
  matches an object by name returns that object directly.
- For find usages, Copilot also asked for snippets (`includeSnippets`). Without snippets there
  is nothing for the engine to judge, so `intent` is ignored.

### What is sent

For object search, the System One model receives the intent, the requested object types, and
for each candidate its **name, type, and description**. It does not receive ABAP source code,
package names, URIs, or your connection details.

!!! warning "Find usages and source search send ABAP source"
    For these two features each question carries a few lines of ABAP source (the snippet or the
    matched line with its context), along with the object name and type and the intent. With
    Jev that source leaves your network and goes to TypeSafe. Use Laya, or leave these features
    off, if your organization does not allow that.

!!! warning "Jev sends this to TypeSafe"
    With Jev, the intent and candidate descriptions leave your network, as they do from the
    playground. Use Laya if that is not allowed. Your own object names and descriptions
    count as private data.

### How results are chosen

Candidates go to the engine in batches, one yes-or-no question per candidate: up to 20 per
batch for object search and up to 10 for the other two, whose questions carry more text. Each
answer is a probability. The tool then:

- Keeps candidates that score at or above the cutoff, best first for objects and references.
- Tells Copilot how many were hidden and that a call without `intent` shows them.
- Returns the original results, with a note, when no candidate reaches the cutoff.

The cutoff is the row for the feature in `abapfs.systemOne.cutoffs`, a number from 0 to 1 that
defaults to `0.5`.

| Cutoff | Effect |
| --- | --- |
| Lower (e.g. `0.3`) | Keeps more candidates, so fewer correct results are hidden. |
| `0.5` (default) | Balanced. Keeps borderline matches. |
| Higher (e.g. `0.7`) | Shorter lists, which helps when many similar results exist (for example a family of near-identical function modules). |

For object search the engine sees only names and descriptions, so it cannot tell what an
object does. A generic or missing description lowers the score, and two objects with the same
description score alike. Treat the result as a list of leads to inspect, not a verified answer.

### Find usages and source search

- **Find usages** judges each reference by the source snippet around it. Only the page being
  returned (`startIndex` plus `maxResults`) is judged, so paging works as before. References
  for which no snippet could be retrieved are kept and listed after the judged ones. A page of
  more than 100 references is not judged.
- **Source search** judges each match, including matches in enhancements, by the matched line
  and its context lines. An object whose matches are all hidden is left out, and the counts
  reflect what is shown. More than 100 matches are not judged.

### If the engine fails

The tool never fails because of the engine. If it is not configured, cannot be reached, times
out (the whole ranking has 2 minutes), is rate-limited, returns an unusable answer, or the
request is cancelled, the original results are returned unchanged.

### See what it did

Set the **ABAP FS** output channel to **Debug** (the gear icon in the Output panel, **Set
Log Level**). Each engine call logs a line before and after it, and one line listing every
candidate's score. The timestamps show how long each call took, which is typically a few
hundred milliseconds for object search and longer for the other two.
