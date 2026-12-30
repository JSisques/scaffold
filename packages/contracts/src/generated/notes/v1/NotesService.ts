// Original file: proto/notes/v1/notes.proto

import type * as grpc from '@grpc/grpc-js'
import type { MethodDefinition } from '@grpc/proto-loader'
import type { CreateNoteRequest as _notes_v1_CreateNoteRequest, CreateNoteRequest__Output as _notes_v1_CreateNoteRequest__Output } from '../../notes/v1/CreateNoteRequest.js';
import type { CreateNoteResponse as _notes_v1_CreateNoteResponse, CreateNoteResponse__Output as _notes_v1_CreateNoteResponse__Output } from '../../notes/v1/CreateNoteResponse.js';
import type { FindNotesByCriteriaRequest as _notes_v1_FindNotesByCriteriaRequest, FindNotesByCriteriaRequest__Output as _notes_v1_FindNotesByCriteriaRequest__Output } from '../../notes/v1/FindNotesByCriteriaRequest.js';
import type { FindNotesByCriteriaResponse as _notes_v1_FindNotesByCriteriaResponse, FindNotesByCriteriaResponse__Output as _notes_v1_FindNotesByCriteriaResponse__Output } from '../../notes/v1/FindNotesByCriteriaResponse.js';
import type { Note as _notes_v1_Note, Note__Output as _notes_v1_Note__Output } from '../../notes/v1/Note.js';
import type { WatchCreatedNotesRequest as _notes_v1_WatchCreatedNotesRequest, WatchCreatedNotesRequest__Output as _notes_v1_WatchCreatedNotesRequest__Output } from '../../notes/v1/WatchCreatedNotesRequest.js';

export interface NotesServiceClient extends grpc.Client {
  CreateNote(argument: _notes_v1_CreateNoteRequest, metadata: grpc.Metadata, options: grpc.CallOptions, callback: grpc.requestCallback<_notes_v1_CreateNoteResponse__Output>): grpc.ClientUnaryCall;
  CreateNote(argument: _notes_v1_CreateNoteRequest, metadata: grpc.Metadata, callback: grpc.requestCallback<_notes_v1_CreateNoteResponse__Output>): grpc.ClientUnaryCall;
  CreateNote(argument: _notes_v1_CreateNoteRequest, options: grpc.CallOptions, callback: grpc.requestCallback<_notes_v1_CreateNoteResponse__Output>): grpc.ClientUnaryCall;
  CreateNote(argument: _notes_v1_CreateNoteRequest, callback: grpc.requestCallback<_notes_v1_CreateNoteResponse__Output>): grpc.ClientUnaryCall;
  createNote(argument: _notes_v1_CreateNoteRequest, metadata: grpc.Metadata, options: grpc.CallOptions, callback: grpc.requestCallback<_notes_v1_CreateNoteResponse__Output>): grpc.ClientUnaryCall;
  createNote(argument: _notes_v1_CreateNoteRequest, metadata: grpc.Metadata, callback: grpc.requestCallback<_notes_v1_CreateNoteResponse__Output>): grpc.ClientUnaryCall;
  createNote(argument: _notes_v1_CreateNoteRequest, options: grpc.CallOptions, callback: grpc.requestCallback<_notes_v1_CreateNoteResponse__Output>): grpc.ClientUnaryCall;
  createNote(argument: _notes_v1_CreateNoteRequest, callback: grpc.requestCallback<_notes_v1_CreateNoteResponse__Output>): grpc.ClientUnaryCall;
  
  FindNotesByCriteria(argument: _notes_v1_FindNotesByCriteriaRequest, metadata: grpc.Metadata, options: grpc.CallOptions, callback: grpc.requestCallback<_notes_v1_FindNotesByCriteriaResponse__Output>): grpc.ClientUnaryCall;
  FindNotesByCriteria(argument: _notes_v1_FindNotesByCriteriaRequest, metadata: grpc.Metadata, callback: grpc.requestCallback<_notes_v1_FindNotesByCriteriaResponse__Output>): grpc.ClientUnaryCall;
  FindNotesByCriteria(argument: _notes_v1_FindNotesByCriteriaRequest, options: grpc.CallOptions, callback: grpc.requestCallback<_notes_v1_FindNotesByCriteriaResponse__Output>): grpc.ClientUnaryCall;
  FindNotesByCriteria(argument: _notes_v1_FindNotesByCriteriaRequest, callback: grpc.requestCallback<_notes_v1_FindNotesByCriteriaResponse__Output>): grpc.ClientUnaryCall;
  findNotesByCriteria(argument: _notes_v1_FindNotesByCriteriaRequest, metadata: grpc.Metadata, options: grpc.CallOptions, callback: grpc.requestCallback<_notes_v1_FindNotesByCriteriaResponse__Output>): grpc.ClientUnaryCall;
  findNotesByCriteria(argument: _notes_v1_FindNotesByCriteriaRequest, metadata: grpc.Metadata, callback: grpc.requestCallback<_notes_v1_FindNotesByCriteriaResponse__Output>): grpc.ClientUnaryCall;
  findNotesByCriteria(argument: _notes_v1_FindNotesByCriteriaRequest, options: grpc.CallOptions, callback: grpc.requestCallback<_notes_v1_FindNotesByCriteriaResponse__Output>): grpc.ClientUnaryCall;
  findNotesByCriteria(argument: _notes_v1_FindNotesByCriteriaRequest, callback: grpc.requestCallback<_notes_v1_FindNotesByCriteriaResponse__Output>): grpc.ClientUnaryCall;
  
  WatchCreatedNotes(argument: _notes_v1_WatchCreatedNotesRequest, metadata: grpc.Metadata, options?: grpc.CallOptions): grpc.ClientReadableStream<_notes_v1_Note__Output>;
  WatchCreatedNotes(argument: _notes_v1_WatchCreatedNotesRequest, options?: grpc.CallOptions): grpc.ClientReadableStream<_notes_v1_Note__Output>;
  watchCreatedNotes(argument: _notes_v1_WatchCreatedNotesRequest, metadata: grpc.Metadata, options?: grpc.CallOptions): grpc.ClientReadableStream<_notes_v1_Note__Output>;
  watchCreatedNotes(argument: _notes_v1_WatchCreatedNotesRequest, options?: grpc.CallOptions): grpc.ClientReadableStream<_notes_v1_Note__Output>;
  
}

export interface NotesServiceHandlers extends grpc.UntypedServiceImplementation {
  CreateNote: grpc.handleUnaryCall<_notes_v1_CreateNoteRequest__Output, _notes_v1_CreateNoteResponse>;
  
  FindNotesByCriteria: grpc.handleUnaryCall<_notes_v1_FindNotesByCriteriaRequest__Output, _notes_v1_FindNotesByCriteriaResponse>;
  
  WatchCreatedNotes: grpc.handleServerStreamingCall<_notes_v1_WatchCreatedNotesRequest__Output, _notes_v1_Note>;
  
}

export interface NotesServiceDefinition extends grpc.ServiceDefinition {
  CreateNote: MethodDefinition<_notes_v1_CreateNoteRequest, _notes_v1_CreateNoteResponse, _notes_v1_CreateNoteRequest__Output, _notes_v1_CreateNoteResponse__Output>
  FindNotesByCriteria: MethodDefinition<_notes_v1_FindNotesByCriteriaRequest, _notes_v1_FindNotesByCriteriaResponse, _notes_v1_FindNotesByCriteriaRequest__Output, _notes_v1_FindNotesByCriteriaResponse__Output>
  WatchCreatedNotes: MethodDefinition<_notes_v1_WatchCreatedNotesRequest, _notes_v1_Note, _notes_v1_WatchCreatedNotesRequest__Output, _notes_v1_Note__Output>
}
