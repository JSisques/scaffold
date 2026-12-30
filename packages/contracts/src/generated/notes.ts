import type * as grpc from '@grpc/grpc-js';
import type { EnumTypeDefinition, MessageTypeDefinition } from '@grpc/proto-loader';

import type { CreateNoteRequest as _notes_v1_CreateNoteRequest, CreateNoteRequest__Output as _notes_v1_CreateNoteRequest__Output } from './notes/v1/CreateNoteRequest.js';
import type { CreateNoteResponse as _notes_v1_CreateNoteResponse, CreateNoteResponse__Output as _notes_v1_CreateNoteResponse__Output } from './notes/v1/CreateNoteResponse.js';
import type { DeleteNoteRequest as _notes_v1_DeleteNoteRequest, DeleteNoteRequest__Output as _notes_v1_DeleteNoteRequest__Output } from './notes/v1/DeleteNoteRequest.js';
import type { DeleteNoteResponse as _notes_v1_DeleteNoteResponse, DeleteNoteResponse__Output as _notes_v1_DeleteNoteResponse__Output } from './notes/v1/DeleteNoteResponse.js';
import type { Filter as _notes_v1_Filter, Filter__Output as _notes_v1_Filter__Output } from './notes/v1/Filter.js';
import type { FindNotesByCriteriaRequest as _notes_v1_FindNotesByCriteriaRequest, FindNotesByCriteriaRequest__Output as _notes_v1_FindNotesByCriteriaRequest__Output } from './notes/v1/FindNotesByCriteriaRequest.js';
import type { FindNotesByCriteriaResponse as _notes_v1_FindNotesByCriteriaResponse, FindNotesByCriteriaResponse__Output as _notes_v1_FindNotesByCriteriaResponse__Output } from './notes/v1/FindNotesByCriteriaResponse.js';
import type { Note as _notes_v1_Note, Note__Output as _notes_v1_Note__Output } from './notes/v1/Note.js';
import type { NotesServiceClient as _notes_v1_NotesServiceClient, NotesServiceDefinition as _notes_v1_NotesServiceDefinition } from './notes/v1/NotesService.js';
import type { Pagination as _notes_v1_Pagination, Pagination__Output as _notes_v1_Pagination__Output } from './notes/v1/Pagination.js';
import type { Sort as _notes_v1_Sort, Sort__Output as _notes_v1_Sort__Output } from './notes/v1/Sort.js';
import type { UpdateNoteRequest as _notes_v1_UpdateNoteRequest, UpdateNoteRequest__Output as _notes_v1_UpdateNoteRequest__Output } from './notes/v1/UpdateNoteRequest.js';
import type { UpdateNoteResponse as _notes_v1_UpdateNoteResponse, UpdateNoteResponse__Output as _notes_v1_UpdateNoteResponse__Output } from './notes/v1/UpdateNoteResponse.js';
import type { WatchCreatedNotesRequest as _notes_v1_WatchCreatedNotesRequest, WatchCreatedNotesRequest__Output as _notes_v1_WatchCreatedNotesRequest__Output } from './notes/v1/WatchCreatedNotesRequest.js';

type SubtypeConstructor<Constructor extends new (...args: any) => any, Subtype> = {
  new(...args: ConstructorParameters<Constructor>): Subtype;
};

export interface ProtoGrpcType {
  notes: {
    v1: {
      CreateNoteRequest: MessageTypeDefinition<_notes_v1_CreateNoteRequest, _notes_v1_CreateNoteRequest__Output>
      CreateNoteResponse: MessageTypeDefinition<_notes_v1_CreateNoteResponse, _notes_v1_CreateNoteResponse__Output>
      DeleteNoteRequest: MessageTypeDefinition<_notes_v1_DeleteNoteRequest, _notes_v1_DeleteNoteRequest__Output>
      DeleteNoteResponse: MessageTypeDefinition<_notes_v1_DeleteNoteResponse, _notes_v1_DeleteNoteResponse__Output>
      Filter: MessageTypeDefinition<_notes_v1_Filter, _notes_v1_Filter__Output>
      FilterOperator: EnumTypeDefinition
      FindNotesByCriteriaRequest: MessageTypeDefinition<_notes_v1_FindNotesByCriteriaRequest, _notes_v1_FindNotesByCriteriaRequest__Output>
      FindNotesByCriteriaResponse: MessageTypeDefinition<_notes_v1_FindNotesByCriteriaResponse, _notes_v1_FindNotesByCriteriaResponse__Output>
      Note: MessageTypeDefinition<_notes_v1_Note, _notes_v1_Note__Output>
      NotesService: SubtypeConstructor<typeof grpc.Client, _notes_v1_NotesServiceClient> & { service: _notes_v1_NotesServiceDefinition }
      Pagination: MessageTypeDefinition<_notes_v1_Pagination, _notes_v1_Pagination__Output>
      Sort: MessageTypeDefinition<_notes_v1_Sort, _notes_v1_Sort__Output>
      SortDirection: EnumTypeDefinition
      UpdateNoteRequest: MessageTypeDefinition<_notes_v1_UpdateNoteRequest, _notes_v1_UpdateNoteRequest__Output>
      UpdateNoteResponse: MessageTypeDefinition<_notes_v1_UpdateNoteResponse, _notes_v1_UpdateNoteResponse__Output>
      WatchCreatedNotesRequest: MessageTypeDefinition<_notes_v1_WatchCreatedNotesRequest, _notes_v1_WatchCreatedNotesRequest__Output>
    }
  }
}

