// Original file: proto/notes/v1/notes.proto

export const SortDirection = {
  SORT_DIRECTION_UNSPECIFIED: 'SORT_DIRECTION_UNSPECIFIED',
  SORT_DIRECTION_ASC: 'SORT_DIRECTION_ASC',
  SORT_DIRECTION_DESC: 'SORT_DIRECTION_DESC',
} as const;

export type SortDirection =
  | 'SORT_DIRECTION_UNSPECIFIED'
  | 0
  | 'SORT_DIRECTION_ASC'
  | 1
  | 'SORT_DIRECTION_DESC'
  | 2

export type SortDirection__Output = typeof SortDirection[keyof typeof SortDirection]
