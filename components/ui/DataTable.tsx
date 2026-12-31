import type { ReactNode } from "react";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  render?: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  emptyMessage?: string;
  maxHeight?: string;
}

export function DataTable<T extends object>({
  columns,
  rows,
  emptyMessage = "No records to display.",
  maxHeight,
}: DataTableProps<T>) {
  return (
    <div
      className="table-wrap"
      style={maxHeight ? { maxHeight } : undefined}
    >
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className={column.align === "right" ? "align-right" : undefined}
                scope="col"
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td className="table-empty" colSpan={Math.max(columns.length, 1)}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {columns.map((column) => {
                  const value = (row as Record<string, unknown>)[column.key];
                  const content = column.render
                    ? column.render(row)
                    : value === null || value === undefined
                      ? ""
                      : String(value);
                  return (
                    <td
                      key={column.key}
                      className={
                        column.align === "right" ? "align-right" : undefined
                      }
                      title={
                        !column.render && typeof value === "string"
                          ? value
                          : undefined
                      }
                    >
                      {content}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
