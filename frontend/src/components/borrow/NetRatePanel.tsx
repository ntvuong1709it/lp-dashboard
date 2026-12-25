import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useNetRate } from "../../api/client";
import type { NetRatePointDto } from "../../api/types";
import { shortDay } from "../../lib/borrow";
import { chart as theme } from "../../lib/chartTheme";
import { weekdayDate } from "../../lib/dates";
import { formatPercent } from "../../lib/format";
import { useOwner } from "../../lib/owner";
import { usePersistentState } from "../../lib/usePersistentState";
import { ErrorText, Panel, Segmented, Skeleton } from "../ui";

type Period = 30 | 90 | "all";

const PERIODS: { label: string; value: Period }[] = [
  { label: "30d", value: 30 },
  { label: "90d", value: 90 },
  { label: "All", value: "all" },
];

/** What the Aave loans cost after the yield on the collateral, per day, with every asset and wallet combined. */
export function NetRatePanel() {
  const { owner } = useOwner();
  const [period, setPeriod] = usePersistentState<Period>("lpdash.borrow.netRatePeriod", 90);
  const history = useNetRate(owner, period === "all" ? null : period);
  const data = history.data;

  // No Aave loan now or in the stored history: nothing to show.
  if (data && data.nowPercent == null && !data.hasHistory) return null;

  return (
    <Panel title="Net Aave interest rate" actions={<Segmented label="Period" options={PERIODS} value={period} onChange={setPeriod} />}>
      {history.error ? (
        <ErrorText error={history.error} />
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <dl className="mb-3 flex flex-wrap gap-x-8 gap-y-2">
            <Figure label="Now" value={formatPercent(data.nowPercent)} />
            <Figure label="Average" value={formatPercent(data.averagePercent)} />
            <Figure
              label="Range"
              value={data.lowestPercent == null ? "—" : `${formatPercent(data.lowestPercent)} to ${formatPercent(data.highestPercent)}`}
            />
          </dl>
          {data.points.length < 2 ? (
            <p className="text-sm text-faint">
              {data.nowPercent == null
                ? "No Aave loan in this period. Choose a longer one to see earlier rates."
                : "Rate history is still building up. It needs at least two full days."}
            </p>
          ) : (
            <div className="h-56">
              <ResponsiveContainer>
                <LineChart data={data.points}>
                  <CartesianGrid stroke={theme.grid} vertical={false} />
                  <XAxis dataKey="date" stroke={theme.axis} fontSize={11} tickFormatter={shortDay} minTickGap={28} />
                  <YAxis stroke={theme.axis} fontSize={11} tickFormatter={(v) => `${Number(v).toFixed(1)}%`} width={48} domain={["auto", "auto"]} />
                  <Tooltip content={<RateTooltip />} />
                  <ReferenceLine y={0} stroke={theme.axis} />
                  {data.averagePercent != null && <ReferenceLine y={data.averagePercent} stroke={theme.axis} strokeDasharray="4 3" />}
                  <Line dataKey="netPercent" name="Net rate" stroke={theme.a} strokeWidth={2} dot={false} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className="mt-2 text-xs text-faint">
            What your Aave loan costs after the yield on your collateral, as a share of the loan. Below 0%, the collateral earns more than the
            loan costs. The dashed line is the average.
          </p>
        </>
      )}
    </Panel>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-[.05em] text-muted">{label}</dt>
      <dd className="num mt-0.5 text-xl font-medium">{value}</dd>
    </div>
  );
}

/** The day's sum: loan rate, minus what the collateral paid back, is the net rate. */
function RateTooltip({ active, payload }: { active?: boolean; payload?: { payload?: NetRatePointDto }[] }) {
  const day = payload?.[0]?.payload;
  if (!active || day?.netPercent == null || day.offsetPercent == null) return null;
  return (
    <div className="rounded-md px-3 py-2 text-xs shadow-lg" style={{ background: theme.tooltip.background, border: theme.tooltip.border }}>
      <div className="mb-1 text-fg-2">{weekdayDate(day.date)}</div>
      <Row label="Loan rate" value={formatPercent(day.loanPercent)} />
      <Row label="Collateral yield, as a share of the loan" value={formatPercent(day.offsetPercent === 0 ? 0 : -day.offsetPercent)} />
      <div className="mt-1 border-t border-line-strong pt-1 font-medium text-fg">
        <Row label="Net rate" value={formatPercent(day.netPercent)} />
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span>{label}</span>
      <span className="num">{value}</span>
    </div>
  );
}
