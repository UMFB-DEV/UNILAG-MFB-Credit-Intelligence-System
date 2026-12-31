import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Metric } from "@/components/ui/Metric";
import { formatWholeNumber } from "@/lib/format";
import {
  getDashboardStats,
  getLatestAssessments,
  type DashboardAssessmentRow,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

const columns: DataTableColumn<DashboardAssessmentRow>[] = [
  { key: "assessment_date", header: "assessment_date" },
  { key: "customer_ref", header: "customer_ref" },
  { key: "full_name", header: "full_name" },
  { key: "combined_score", header: "combined_score", align: "right" },
  { key: "risk_band", header: "risk_band" },
  { key: "assessed_by", header: "assessed_by" },
];

export default async function DashboardPage() {
  const [stats, latest] = await Promise.all([
    getDashboardStats(),
    getLatestAssessments(15),
  ]);
  const average =
    stats.averageScore !== null && stats.averageScore !== 0
      ? `${formatWholeNumber(stats.averageScore)}/1,000`
      : "—";

  return (
    <>
      <h2 className="page-header">Credit Intelligence Dashboard</h2>

      <div className="metric-grid metric-grid-4">
        <Metric label="Registered customers" value={stats.customers} />
        <Metric label="Assessments completed" value={stats.assessments} />
        <Metric label="High-risk assessments" value={stats.highRisk} />
        <Metric label="Average score" value={average} />
      </div>

      <h3 className="subheader">Latest assessments</h3>
      <DataTable
        columns={columns}
        rows={latest}
        maxHeight="26rem"
        emptyMessage="No assessments recorded yet."
      />

      <p className="caption">
        Dashboard figures reflect records entered into this installation; they
        are not portfolio-wide bank figures.
      </p>
    </>
  );
}
