import { Builder, type DateValueObject } from "@jsisques/ddd-kit/domain";
import { NoteAggregate } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import type { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import type { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";

/** Builds new and stored notes. Without an id, the note gets a fresh one. */
export class NoteBuilder extends Builder<NoteAggregate> {
  private id?: NoteIdValueObject;
  private title?: NoteTitleValueObject;
  private content?: NoteContentValueObject;
  private createdAt?: DateValueObject;
  private version?: number;

  withId(id: NoteIdValueObject): this {
    this.id = id;
    return this;
  }

  withTitle(title: NoteTitleValueObject): this {
    this.title = title;
    return this;
  }

  withContent(content: NoteContentValueObject): this {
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

  build(): NoteAggregate {
    this.validate();
    return new NoteAggregate({
      id: this.id ?? NoteIdValueObject.generate(),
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
