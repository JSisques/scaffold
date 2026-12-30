// Original file: proto/notes/v1/notes.proto


export interface Pagination {
  'page'?: (number);
  'pageSize'?: (number);
  '_page'?: "page";
  '_pageSize'?: "pageSize";
}

export interface Pagination__Output {
  'page'?: (number);
  'pageSize'?: (number);
}
