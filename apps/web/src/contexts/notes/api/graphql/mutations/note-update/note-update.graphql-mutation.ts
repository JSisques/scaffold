export const NOTE_UPDATE_MUTATION = String(/* GraphQL */ `
  mutation NoteUpdate($input: NoteUpdateInput!) {
    updateNote(input: $input) {
      id
    }
  }
`);
