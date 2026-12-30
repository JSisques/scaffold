// Original file: proto/notes/v1/notes.proto

import type { Note as _notes_v1_Note, Note__Output as _notes_v1_Note__Output } from '../../notes/v1/Note.js';

export interface FindNotesByCriteriaResponse {
  'items'?: (_notes_v1_Note)[];
  'total'?: (number);
  'page'?: (number);
  'pageSize'?: (number);
}

export interface FindNotesByCriteriaResponse__Output {
  'items': (_notes_v1_Note__Output)[];
  'total': (number);
  'page': (number);
  'pageSize': (number);
}
