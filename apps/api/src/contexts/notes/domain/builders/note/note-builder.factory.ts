import type { IBuilderFactory } from "@jsisques/ddd-kit/domain";
import { NoteBuilder } from "./note.builder";

export const NOTE_BUILDER_FACTORY = Symbol("NOTE_BUILDER_FACTORY");

export type INoteBuilderFactory = IBuilderFactory<NoteBuilder>;

export class NoteBuilderFactory implements INoteBuilderFactory {
  create(): NoteBuilder {
    return new NoteBuilder();
  }
}
