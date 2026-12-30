export const NOTE_DELETE_MUTATION = String(/* GraphQL */ `
  mutation NoteDelete($input: NoteDeleteInput!) {
    deleteNote(input: $input) {
      id
    }
  }
`);
