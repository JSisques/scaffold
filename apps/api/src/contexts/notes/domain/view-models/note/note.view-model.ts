export interface INoteViewModelProps {
  id: string;
  title: string;
  content: string;
  createdAt: Date;
  version: number;
}

export class NoteViewModel {
  readonly id: string;
  readonly title: string;
  readonly content: string;
  readonly createdAt: Date;
  readonly version: number;

  constructor(props: INoteViewModelProps) {
    this.id = props.id;
    this.title = props.title;
    this.content = props.content;
    this.createdAt = props.createdAt;
    this.version = props.version;
  }
}
