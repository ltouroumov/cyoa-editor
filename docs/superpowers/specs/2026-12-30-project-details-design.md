# Editing project details

## Intent

Authors can set a project's title, author, version, tags and description in the
editor, and these travel with the exported file.

## Scope

In: the five fields above, a dialog to edit them, export and import, and
showing them in the library.

Out: other project settings (pages, backpack, default styles), version history
for details, rich text in the description, searching by anything but name, and
anything in the viewer.

## Approaches

Storage: the details live on the library entry (`editor_projects`), next to
`name` and `tags`. Keeping them in the project data would version them, which
is not wanted.

Editing:

- **A. A "Project details" dialog (chosen).** Works without opening the
  project, and Save/Cancel suits data outside auto-save. Later project settings
  need their own screen.
- **B. A "Project" tab.** Could hold those settings later, but they are
  versioned and these details are not, and it needs the project open.

## Design

**Data.** `EditorProject` gains optional `author`, `version` and `description`
strings. They are not indexed, so the database needs no migration.
`currentVersion` keeps its name in code.

**Dialog.** Title, Author, Version, Tags, Description (plain multi-line text),
with Cancel and Save. It opens from a button on each library entry and from an
item in the editor's menu drawer. Nothing is written until Save. Values are
trimmed, a blank title is refused, and empty or repeated tags are dropped.
Saving updates "Last Modified", and the drawer shows the new title at once. A
failed save shows an error and keeps the dialog open.

**File.** `$project` holds `name`, `author`, `version`, `description` and
`tags`. All but `name` are optional and left out when empty, so older files
still import. A file with a wrong type in any of them is refused as an invalid
schema. Unknown keys are ignored. V1 imports start with these fields empty.
Cloning copies them.

**Library.** "Version: 3" becomes "Revision: 3". Each entry also shows the
author and version when set, and the description cut to two lines.

**Code.** Reading and writing the details goes in `app/lib/editor/library.ts`
and `app/lib/import/project.ts`, with tests. The dialog is a component under
`app/components/editor/`.

**Docs.** Update `$project` in `docs/formats/v2.md`, and the Library and
Project settings tables in `docs/v2-features.md`.
