import type { IHttpClient } from "@jsisques/react-kit/http";
import { describe, expect, it, vi } from "vitest";
import { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import { NoteWriteRestRepository } from "./note-write-rest.repository";

describe("NoteWriteRestRepository", () => {
  it("posts the plain values of the note", async () => {
    const post = vi.fn().mockResolvedValue({ id: "1" });

    const result = await new NoteWriteRestRepository({
      post,
    } as unknown as IHttpClient).create({
      title: new NoteTitleValueObject("Hello"),
      content: new NoteContentValueObject("World"),
    });

    expect(post).toHaveBeenCalledWith("/notes", {
      body: { title: "Hello", content: "World" },
    });
    expect(result).toEqual({ id: "1" });
  });
});
