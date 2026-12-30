// The gRPC service of the notes: what the server, its tests and any client need
// to load the `.proto` in the same way.
import type { Options } from "@grpc/proto-loader";
import { fileURLToPath, URL } from "node:url";

export const NOTES_GRPC_PACKAGE = "notes.v1";

export const NOTES_PROTO_PATH = fileURLToPath(
  new URL("../../proto/notes/v1/notes.proto", import.meta.url),
);

/** The same as in the `proto` script, so that the types say what arrives. */
export const NOTES_LOADER_OPTIONS: Options = {
  longs: String,
  enums: String,
  defaults: true,
};

export type { ProtoGrpcType as INotesProtoPackage } from "../generated/notes.js";
export type { CreateNoteRequest__Output as ICreateNoteRequest } from "../generated/notes/v1/CreateNoteRequest.js";
export type { CreateNoteResponse as ICreateNoteResponse } from "../generated/notes/v1/CreateNoteResponse.js";
export type { DeleteNoteRequest__Output as IDeleteNoteRequest } from "../generated/notes/v1/DeleteNoteRequest.js";
export type { DeleteNoteResponse as IDeleteNoteResponse } from "../generated/notes/v1/DeleteNoteResponse.js";
export type { FindNotesByCriteriaRequest__Output as IFindNotesByCriteriaRequest } from "../generated/notes/v1/FindNotesByCriteriaRequest.js";
export type { FindNotesByCriteriaResponse as IFindNotesByCriteriaResponse } from "../generated/notes/v1/FindNotesByCriteriaResponse.js";
export type { Note as INote } from "../generated/notes/v1/Note.js";
export type { UpdateNoteRequest__Output as IUpdateNoteRequest } from "../generated/notes/v1/UpdateNoteRequest.js";
export type { UpdateNoteResponse as IUpdateNoteResponse } from "../generated/notes/v1/UpdateNoteResponse.js";
