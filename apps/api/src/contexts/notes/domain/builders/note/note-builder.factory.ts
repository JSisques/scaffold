import type { IBuilderFactory } from "@jsisques/ddd-kit/domain";
import { NoteBuilder } from "./note.builder";

export const NOTE_BUILDER_FACTORY_TOKEN = Symbol("NOTE_BUILDER_FACTORY_TOKEN");

export type INoteBuilderFactory = IBuilderFactory<NoteBuilder>;

export class NoteBuilderFactory implements INoteBuilderFactory {
  create(): NoteBuilder {
    return new NoteBuilder();
  }
}
