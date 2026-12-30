/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export interface ICriteriaInput {
  filters?: Array<IFilterInput> | null | undefined;
  pagination?: IPaginationInput | null | undefined;
  sorts?: Array<ISortInput> | null | undefined;
}

export interface IFilterInput {
  field: string;
  operator: IFilterOperator;
  value?: unknown;
}

export type IFilterOperator =
  | 'contains'
  | 'eq'
  | 'gt'
  | 'gte'
  | 'in'
  | 'lt'
  | 'lte'
  | 'neq';

export interface INoteCreateInput {
  content: string;
  title: string;
}

export interface INoteDeleteInput {
  id: string;
}

export interface INoteUpdateInput {
  content?: string | null | undefined;
  id: string;
  title?: string | null | undefined;
}

export interface IPaginationInput {
  page?: number | null | undefined;
  pageSize?: number | null | undefined;
}

export type ISortDirection =
  | 'asc'
  | 'desc';

export interface ISortInput {
  direction: ISortDirection;
  field: string;
}

export interface INoteFieldsFragment { id: string, title: string, content: string, createdAt: string, version: number }

export type INoteCreateMutationVariables = Exact<{
  input: INoteCreateInput;
}>;


export interface INoteCreateMutation { createNote: { id: string } }

export type INoteDeleteMutationVariables = Exact<{
  input: INoteDeleteInput;
}>;


export interface INoteDeleteMutation { deleteNote: { id: string } }

export type INoteUpdateMutationVariables = Exact<{
  input: INoteUpdateInput;
}>;


export interface INoteUpdateMutation { updateNote: { id: string } }

export type INoteFindByCriteriaQueryVariables = Exact<{
  criteria?: ICriteriaInput | null | undefined;
}>;


export interface INoteFindByCriteriaQuery { notes: { total: number, page: number, pageSize: number, items: Array<{ id: string, title: string, content: string, createdAt: string, version: number }> } }
