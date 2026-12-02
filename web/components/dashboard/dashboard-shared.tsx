import type { AccessScope } from "@/services/access-control";
import { FISCAL_YEARS } from "@/services/fiscal-year";
import type {
  AgencyCoverageRow,
  AgencyOption,
  AppUserRow,
  District,
  IntakeEvaluationStatus,
  IntakeFormData,
  IntakeRecordRow,
  Province,
  ProvinceCoverageRow,
} from "@/types/mvp";

export type WorkspaceMenuView =
  | "dashboard"
  | "intake"
  | "healthIssues"
  | "users"
  | "workOverview"
  | "kpi";

export type DashboardSectionProps = {
  formData: IntakeFormData;
  refreshKey: number;
  accessScope?: AccessScope;
  viewMode?: "public" | "backoffice";
  hideSavedRecords?: boolean;
  currentUser?: AppUserRow | null;
  isUserLoading?: boolean;
  activeWorkspaceView?: WorkspaceMenuView;
  onSelectWorkspaceView?: (view: WorkspaceMenuView) => void;
  onFormDataChange?: (nextFormData: IntakeFormData) => void;
  onDataSaved?: () => void;
  onLoggedOut?: () => void;
  onSelectDistrictForIntake?: (selection: { agencyCode: string; provinceCode: string; districtCode: string }) => void;
};

export type SavedRecordDraft = {
  fiscalYear: number;
  agencyCode: string;
  provinceCode: string;
  districtCode: string;
  healthIssue: string;
  healthIssueId: string;
  healthIssueMembershipId: string;
  healthIssueGroup: string;
};

export type ProvinceSubmissionProgress = {
  provinceCode: string;
  provinceName: string;
  agencyCode: string;
  agencyName: string;
  totalDistricts: number;
  submittedDistricts: number;
  pendingDistricts: number;
  submittedPercent: number;
  pendingPercent: number;
};

export type AgencySubmissionProgressGroup = {
  agencyCode: string;
  agencyName: string;
  totalDistricts: number;
  submittedDistricts: number;
  provinces: ProvinceSubmissionProgress[];
};

export type CoverageChartRow = {
  code: string;
  name: string;
  record_count: number;
  submitted_count?: number;
  pending_count?: number;
  total_count?: number;
  submitted_percent?: number;
  pending_percent?: number;
  selected: boolean;
};

export type ProvinceHealthIssueRecord = {
  agencyCode: string;
  provinceCode: string;
  districtCode: string;
  districtName: string;
  subdistrictCode?: string;
  subdistrictName?: string;
  healthIssue: string;
  healthIssueGroup: string | null;
  evaluationStatus: IntakeEvaluationStatus | null;
};

export type HealthIssueDonutRow = {
  issue: string;
  count: number;
  color: string;
};

export type DashboardInsightTab = "assessment" | "evaluation" | "group";
export type DashboardRootView = "home" | "agencyOverview";

export type HealthIssueEvaluationRow = {
  issue: string;
  passCount: number;
  failCount: number;
  unknownCount: number;
  totalCount: number;
  passPercent: number;
  failPercent: number;
};

export const fiscalYears = [...FISCAL_YEARS];
export const latestRecordsPageSize = 10;
export const nationalDistrictAreaCount = 928;
export const dashboardHealthIssueGroupOrder = [
  "royal_initiative",
  "communicable_disease",
  "noncommunicable_disease",
  "health_risk_factor",
  "occupational_environmental_disease",
  "systemic_prevention_mechanism",
] as const;
export const healthIssueDonutColors = ["#e11d48", "#2563eb", "#f59e0b", "#16a34a", "#7c3aed", "#0891b2", "#ea580c", "#475569", "#db2777", "#65a30d"];
export const healthIssueGroupLabels: Record<string, string> = {
  royal_initiative: "โครงการพระราชดำริ โครงการเฉลิมพระเกียรติฯ",
  communicable_disease: "กลุ่มโรคติดต่อ",
  noncommunicable_disease: "กลุ่มโรคไม่ติดต่อ",
  health_risk_factor: "กลุ่มปัจจัยเสี่ยงด้านสุขภาพ",
  occupational_environmental_disease: "กลุ่มโรคจากการประกอบอาชีพและสิ่งแวดล้อม",
  systemic_prevention_mechanism: "กลุ่มการพัฒนากลไกป้องกันควบคุมโรคเชิงระบบ",
  disease_health_risk: "โรคและภัยสุขภาพ",
  context_driver: "ประเด็นการขับเคลื่อนตามบริบท",
  legacy_unresolved: "ข้อมูลเดิมที่ยังไม่ระบุกลุ่ม",
  other: "อื่นๆ / ไม่อยู่ในรายการหลัก",
};
export const recordCountLabelFormatter = (value: unknown) => Number(value ?? 0).toLocaleString("th-TH");
export const percentLabelFormatter = (value: unknown) => {
  const percent = Number(value ?? 0);
  if (percent <= 0) return "";
  return `${percent.toLocaleString("th-TH", { maximumFractionDigits: 2 })}%`;
};
export const donutPercentLabelFormatter = (props: any) => {
  const rawPercent = Number(props.percent ?? 0);
  const value = rawPercent > 1 ? rawPercent : rawPercent * 100;
  if (value <= 0) return null;

  const cx = Number(props.cx ?? 0);
  const cy = Number(props.cy ?? 0);
  const midAngle = Number(props.midAngle ?? 0);
  const innerRadius = Number(props.innerRadius ?? 0);
  const outerRadius = Number(props.outerRadius ?? 0);
  const radius = innerRadius + (outerRadius - innerRadius) * 0.52;
  const radians = -midAngle * (Math.PI / 180);
  const x = cx + radius * Math.cos(radians);
  const y = cy + radius * Math.sin(radians);
  const percent = value < 1
    ? "<1%"
    : `${value.toLocaleString("th-TH", { maximumFractionDigits: value < 10 ? 1 : 0 })}%`;

  return (
    <text x={x} y={y} fill="#ffffff" textAnchor="middle" dominantBaseline="central" className="overview-issue-donut-label">
      {percent}
    </text>
  );
};

export const recordCountTooltipFormatter = (value: unknown) => [recordCountLabelFormatter(value), "จำนวนข้อมูล"];

export const evaluationStatusTooltipFormatter = (value: unknown, name: unknown) => [
  `${recordCountLabelFormatter(value)} ข้อมูล`,
  name === "passCount" ? "ผ่าน" : name === "failCount" ? "ไม่ผ่าน" : "ยังไม่ระบุผล",
];

export const getRelatedLabel = <T,>(value: T | T[] | null | undefined, picker: (item: T) => string | null | undefined) => {
  const item = Array.isArray(value) ? value[0] : value;
  return item ? picker(item) : undefined;
};
