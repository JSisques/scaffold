// Original file: proto/notes/v1/notes.proto


export interface UpdateNoteRequest {
  'id'?: (string);
  'title'?: (string);
  'content'?: (string);
  '_title'?: "title";
  '_content'?: "content";
}

export interface UpdateNoteRequest__Output {
  'id': (string);
  'title'?: (string);
  'content'?: (string);
}
