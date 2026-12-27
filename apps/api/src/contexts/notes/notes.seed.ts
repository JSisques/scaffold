import { DateValueObject } from "@jsisques/ddd-kit/domain";
import {
  type INoteBuilderFactory,
  NOTE_BUILDER_FACTORY_TOKEN,
} from "./domain/builders/note/note-builder.factory";
import {
  type INoteWriteRepository,
  NOTE_WRITE_REPOSITORY_TOKEN,
} from "./domain/repositories/note-write/note-write.repository";
import { NoteContentValueObject } from "./domain/value-objects/note-content/note-content.vo";
import { NoteIdValueObject } from "./domain/value-objects/note-id/note-id.vo";
import { NoteTitleValueObject } from "./domain/value-objects/note-title/note-title.vo";
import type { Seed } from "@/core/seed/seed.type";

const ACTIONS = ["Plan", "Review", "Prepare", "Write about", "Ideas for"];
const SUBJECTS = [
  "the weekly meeting",
  "the garden",
  "the next trip",
  "the budget",
  "the reading list",
  "the kitchen",
  "the birthday party",
  "the release",
  "the photo album",
  "the language course",
  "the bike repair",
  "the team dinner",
];
const CONTENTS = [
  "Ask for a second opinion first.",
  "- Make a list\n- Choose three things\n- Do the first one today",
  "",
  "It went better than the last time. What helped was to start early, to keep it small and to write down each decision with its reason.\n\nNext time, invite more people.",
];
const FIRST_DATE = Date.UTC(2025, 0, 5, 8, 30);
/** Five days and some hours, so that the notes have different times too. */
const STEP = 125.7 * 60 * 60 * 1000;

/** Always the same 60 notes: the id says if one is already there. */
const NOTES = SUBJECTS.flatMap((subject, row) =>
  ACTIONS.map((action, column) => {
    const index = row * ACTIONS.length + column;
    return {
      id: `01900000-0000-7000-8000-${String(index + 1).padStart(12, "0")}`,
      title: `${action} ${subject}`,
      content: CONTENTS[index % CONTENTS.length]!,
      createdAt: new Date(FIRST_DATE + index * STEP),
    };
  }),
);

export const seed: Seed = async (app) => {
  const builders = app.get<INoteBuilderFactory>(NOTE_BUILDER_FACTORY_TOKEN, {
    strict: false,
  });
  const notes = app.get<INoteWriteRepository>(NOTE_WRITE_REPOSITORY_TOKEN, {
    strict: false,
  });
  let added = 0;
  for (const { id, title, content, createdAt } of NOTES) {
    const noteId = new NoteIdValueObject(id);
    if (await notes.findById(noteId)) {
      continue;
    }
    const note = builders
      .create()
      .withId(noteId)
      .withTitle(new NoteTitleValueObject(title))
      .withContent(new NoteContentValueObject(content))
      .withCreatedAt(new DateValueObject(createdAt))
      .build();
    note.create();
    await notes.save(note);
    added += 1;
  }
  return added;
};
