# Object Activation

Activation compiles your ABAP code and makes it executable — the equivalent of pressing the **Activate** button (or `Ctrl+F3`) in SE80/SE24.

> Unlike SE80, the extension auto-saves the file before activating, so you don't need a separate save step.

## How to Activate

| Method | Action |
|--------|--------|
| Keyboard shortcut | **Alt+Shift+F3** |
| Editor toolbar | Click the activation button (lightning icon) |
| On save | Automatic, if **Auto-activate on save** is enabled in settings |

## Experimental Activation Verification

`abapfs.activation.experimentalVerification` is **off by default**. It is an **application-scoped**
setting: enable it in User Settings only if you want to try the additional single-object activation
checks. Workspace and Folder overrides are not supported.
This workaround is **experimental and brittle**, not a guarantee of atomic activation.

When enabled, ABAP FS compares saved editor text with SAP, checks whether the object remains
inactive after activation, and tries to recover class methods SAP saved without listing them
as inactive. Method comparisons reuse the repository formatter's ABAPLint token-aware whitespace
normalization: repeated horizontal whitespace outside literals is ignored; literal contents are
preserved. No method reordering or formatting writes are performed. Exact-save verification stays
stricter, ignoring only CRLF differences and trailing whitespace between tokens. If tokenization
cannot safely cover the source, comparison falls back to the original text (with CRLF normalized).
If a source read fails, activation stops rather than silently skipping the check.

Recovery temporarily adds a comment to the affected methods, saves the original source back,
and activates again. Both saves are read back from SAP, and the final active source is checked
against the pre-activation snapshot. Recovery stops if the source has changed in the meantime.
These saves use normal locking and transport selection and can prompt for a transport.
Interrupted or cancelled recovery can leave partial activation or a temporary comment in SAP;
review the inactive source before retrying. Concurrent edits are not transactionally protected.

This setting does not change **Load unactivated objects** or explicit batch activation, whose
existing inactive-list verification remains in place.

## Mass Activation

When you edit an object that has related inactive objects (e.g. a program with includes, or a class with methods), the extension detects them automatically and shows a selection dialog:

1. A list of all inactive related objects appears, all pre-selected.
2. Deselect any objects you do **not** want to activate.
3. Confirm — all selected objects are activated together.

This mirrors the mass activation dialog in SE80 that appears when dependent objects are out of sync.
