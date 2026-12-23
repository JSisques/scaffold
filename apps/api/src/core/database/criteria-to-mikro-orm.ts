import type { Criteria, IFilter } from "@jsisques/ddd-kit/domain";
import type { FilterQuery, QueryOrderMap } from "@mikro-orm/core";

export interface IMikroOrmCriteria<TEntity> {
  where: FilterQuery<TEntity>;
  options: {
    orderBy: QueryOrderMap<TEntity>[];
    limit?: number;
    offset?: number;
  };
}

/** Matches no row, on a column of any type. */
const NOTHING = { $in: [] };

function condition({
  field,
  operator,
  value,
}: IFilter): Record<string, unknown> {
  switch (operator) {
    case "eq":
      return { [field]: value };
    case "neq":
      // In SQL a null is not "different from" a value; in `applyCriteria` it is.
      return value === null
        ? { [field]: { $ne: null } }
        : { $or: [{ [field]: { $ne: value } }, { [field]: null }] };
    case "in":
      return { [field]: { $in: [...value] } };
    case "contains":
      // `%`, `_` and `\` are literal text, not LIKE wildcards.
      return {
        [field]:
          typeof value === "string"
            ? { $like: `%${value.replace(/[\\%_]/g, "\\$&")}%` }
            : NOTHING,
      };
    default:
      return {
        [field]: value === null ? NOTHING : { [`$${operator}`]: value },
      };
  }
}

/**
 * Translates a `Criteria` into the arguments of `em.find` / `em.findAndCount`,
 * with the semantics of the kit's `applyCriteria`. It does not check which
 * fields, operators or value types are allowed: that is the query handler's job.
 */
export function criteriaToMikroOrm<TEntity extends object = object>(
  criteria: Criteria,
): IMikroOrmCriteria<TEntity> {
  const { filters, sorts, pagination } = criteria;
  return {
    where: (filters.length === 0
      ? {}
      : { $and: filters.map(condition) }) as FilterQuery<TEntity>,
    options: {
      orderBy: sorts.map(
        ({ field, direction }) =>
          ({ [field]: `${direction} nulls last` }) as QueryOrderMap<TEntity>,
      ),
      ...(pagination === null
        ? {}
        : {
            limit: pagination.pageSize,
            offset: (pagination.page - 1) * pagination.pageSize,
          }),
    },
  };
}
