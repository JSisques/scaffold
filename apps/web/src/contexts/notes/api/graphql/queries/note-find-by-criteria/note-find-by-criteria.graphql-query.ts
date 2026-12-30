import { NOTE_FRAGMENT } from "@/contexts/notes/api/graphql/fragments/note/note.graphql-fragment";

export const NOTE_FIND_BY_CRITERIA_QUERY = String(/* GraphQL */ `
  query NoteFindByCriteria($criteria: CriteriaInput) {
    notes(criteria: $criteria) {
      items {
        ...NoteFields
      }
      total
      page
      pageSize
    }
  }
  ${NOTE_FRAGMENT}
`);
