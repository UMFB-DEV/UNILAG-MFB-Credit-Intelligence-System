import { CsvDownloadButton } from "@/components/ui/CsvDownloadButton";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import type { CsvValue } from "@/lib/csv";
import { getAssessmentHistory } from "@/lib/queries";
import type { AssessmentHistoryRow } from "@/lib/types";

export const dynamic = "force-dynamic";

const columns: DataTableColumn<AssessmentHistoryRow>[] = [
  { key: "id", header: "id", align: "right" },
  { key: "assessment_date", header: "assessment_date" },
  { key: "customer_ref", header: "customer_ref" },
  { key: "full_name", header: "full_name" },
  { key: "traditional_score", header: "traditional_score", align: "right" },
  { key: "behavioural_score", header: "behavioural_score", align: "right" },
  { key: "combined_score", header: "combined_score", align: "right" },
  { key: "risk_band", header: "risk_band" },
  { key: "data_quality", header: "data_quality" },
  { key: "assessed_by", header: "assessed_by" },
];

const HISTORY_HEADERS = columns.map((column) => column.key);

export default async function HistoryPage() {
  const history = await getAssessmentHistory();
  const csvRows: CsvValue[][] = history.map((row) =>
    HISTORY_HEADERS.map(
      (header) => (row as unknown as Record<string, CsvValue>)[header],
    ),
  );

  return (
    <>
      <h2 className="page-header">Assessment History</h2>
      <DataTable
        columns={columns}
        rows={history}
        maxHeight="26rem"
        emptyMessage="No assessments recorded yet."
      />
      {history.length > 0 ? (
        <CsvDownloadButton
          label="Export assessment history"
          filename="assessment_history.csv"
          headers={HISTORY_HEADERS}
          rows={csvRows}
        />
      ) : null}
    </>
  );
}
