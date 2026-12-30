// Original file: proto/notes/v1/notes.proto

import type { SortDirection as _notes_v1_SortDirection, SortDirection__Output as _notes_v1_SortDirection__Output } from '../../notes/v1/SortDirection.js';

export interface Sort {
  'field'?: (string);
  'direction'?: (_notes_v1_SortDirection);
}

export interface Sort__Output {
  'field': (string);
  'direction': (_notes_v1_SortDirection__Output);
}
