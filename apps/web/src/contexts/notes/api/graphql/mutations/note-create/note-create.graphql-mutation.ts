export const NOTE_CREATE_MUTATION = String(/* GraphQL */ `
  mutation NoteCreate($input: NoteCreateInput!) {
    createNote(input: $input) {
      id
    }
  }
`);
