import {
  Builder,
  type DateValueObject,
  generateUuidV7,
} from "@jsisques/ddd-kit/domain";
import { Note } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import type { NoteContent } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteId } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import type { NoteTitle } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";

/** Builds new and stored notes. Without an id, the note gets a fresh one. */
export class NoteBuilder extends Builder<Note> {
  private id?: NoteId;
  private title?: NoteTitle;
  private content?: NoteContent;
  private createdAt?: DateValueObject;
  private version?: number;

  withId(id: NoteId): this {
    this.id = id;
    return this;
  }

  withTitle(title: NoteTitle): this {
    this.title = title;
    return this;
  }

  withContent(content: NoteContent): this {
    this.content = content;
    return this;
  }

  withCreatedAt(createdAt: DateValueObject): this {
    this.createdAt = createdAt;
    return this;
  }

  withVersion(version: number): this {
    this.version = version;
    return this;
  }

  build(): Note {
    this.validate();
    return new Note({
      id: this.id ?? new NoteId({ value: generateUuidV7() }),
      title: this.title!,
      content: this.content!,
      createdAt: this.createdAt!,
      version: this.version,
    });
  }

  protected requiredFields(): Readonly<Record<string, unknown>> {
    return {
      title: this.title,
      content: this.content,
      createdAt: this.createdAt,
    };
  }
}
