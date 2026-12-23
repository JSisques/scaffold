import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IInvalidPageSizeExceptionProps {
  pageSize: number;
  maxPageSize: number;
}

export class InvalidPageSizeException extends DomainException<
  typeof InvalidPageSizeException.CODE
> {
  static readonly CODE = "INVALID_PAGE_SIZE";

  constructor(props: IInvalidPageSizeExceptionProps) {
    super(
      InvalidPageSizeException.CODE,
      `The page size ${props.pageSize} is over the maximum of ${props.maxPageSize}`,
    );
  }
}
