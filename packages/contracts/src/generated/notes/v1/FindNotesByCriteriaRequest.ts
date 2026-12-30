// Original file: proto/notes/v1/notes.proto

import type { Filter as _notes_v1_Filter, Filter__Output as _notes_v1_Filter__Output } from '../../notes/v1/Filter.js';
import type { Sort as _notes_v1_Sort, Sort__Output as _notes_v1_Sort__Output } from '../../notes/v1/Sort.js';
import type { Pagination as _notes_v1_Pagination, Pagination__Output as _notes_v1_Pagination__Output } from '../../notes/v1/Pagination.js';

export interface FindNotesByCriteriaRequest {
  'filters'?: (_notes_v1_Filter)[];
  'sorts'?: (_notes_v1_Sort)[];
  'pagination'?: (_notes_v1_Pagination | null);
}

export interface FindNotesByCriteriaRequest__Output {
  'filters': (_notes_v1_Filter__Output)[];
  'sorts': (_notes_v1_Sort__Output)[];
  'pagination': (_notes_v1_Pagination__Output | null);
}
