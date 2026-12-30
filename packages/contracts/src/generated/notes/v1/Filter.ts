// Original file: proto/notes/v1/notes.proto

import type { FilterOperator as _notes_v1_FilterOperator, FilterOperator__Output as _notes_v1_FilterOperator__Output } from '../../notes/v1/FilterOperator.js';

export interface Filter {
  'field'?: (string);
  'operator'?: (_notes_v1_FilterOperator);
  'values'?: (string)[];
}

export interface Filter__Output {
  'field': (string);
  'operator': (_notes_v1_FilterOperator__Output);
  'values': (string)[];
}
