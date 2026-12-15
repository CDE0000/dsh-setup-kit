# Skill picker

Adds a round skill button to the composer's tool row, beside the built-in add control. The button opens a searchable list of the skills the current session can invoke, and picking one inserts `/skill-name ` into the draft. Sending that draft loads the skill exactly like a hand-typed slash command.

## How it works

- The list comes from the Session skill catalog, so it follows the Agent preset and the skills installed for this workspace. Switching the preset or changing the Session reloads the list on the next open.
- Picking a skill only edits the draft; it never sends the message and never loads the skill body by itself. Send the message to load the skill.
- Skills marked as user-invocable only are listed with that marker; they can be picked here but the model does not see them in its own catalog.
- The panel closes on Escape, on a click outside, and after a pick.

## Limitations

- The skill list is fetched per Session; in a brand-new Session before its first message the catalog can briefly be empty, and reopening the panel retries.
- The picker inserts text at the composer caret. When the draft is locked during submission, insertion is refused and the panel asks you to type the command instead.
- Subagent Sessions do not expose a skill catalog, so the list stays empty there.
