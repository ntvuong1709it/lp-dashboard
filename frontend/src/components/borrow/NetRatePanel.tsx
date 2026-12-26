import type { ReactNode } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useNetRate } from "../../api/client";
import type { NetRateNowDto, NetRatePointDto } from "../../api/types";
import { shortDay } from "../../lib/borrow";
import { chart as theme } from "../../lib/chartTheme";
import { weekdayDate } from "../../lib/dates";
import { formatPercent, formatUsdWhole } from "../../lib/format";
import { useOwner } from "../../lib/owner";
import { useHideBalances } from "../../lib/privacy";
import { usePersistentState } from "../../lib/usePersistentState";
import { ErrorText, Panel, Segmented, Skeleton } from "../ui";

type Period = 30 | 90 | "all";

const PERIODS: { label: string; value: Period }[] = [
  { label: "30d", value: 30 },
  { label: "90d", value: 90 },
  { label: "All", value: "all" },
];

/**
 * What the Aave loans cost after the yield on the collateral, with every asset and wallet combined: now, as a share of the loan and of
 * the owner's own money, and over time as a share of the loan.
 */
export function NetRatePanel() {
  useHideBalances();
  const { owner, selected, addresses } = useOwner();
  const [period, setPeriod] = usePersistentState<Period>("lpdash.borrow.netRatePeriod", 90);
  const history = useNetRate(owner, period === "all" ? null : period);
  const data = history.data;

  // No Aave loan now or in the stored history: nothing to show.
  if (data && data.now == null && !data.hasHistory) return null;

  return (
    <Panel title="Net Aave interest">
      {history.error ? (
        <ErrorText error={history.error} />
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          {data.now && <CurrentCost now={data.now} combined={selected == null && addresses.length > 1} />}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Cost of the loan over time</h3>
            <Segmented label="Period" options={PERIODS} value={period} onChange={setPeriod} />
          </div>
          <dl className="mb-3 mt-1 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <Stat label="Average" value={formatPercent(data.averagePercent)} />
            <Stat
              label="Range"
              value={data.lowestPercent == null ? "—" : `${formatPercent(data.lowestPercent)} to ${formatPercent(data.highestPercent)}`}
            />
          </dl>
          {data.points.length < 2 ? (
            <p className="text-sm text-faint">
              {data.now == null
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
            Loan interest minus collateral yield, as a share of the loan. Below 0%, the collateral earns more than the loan costs. The dashed
            line is the average.
          </p>
        </>
      )}
    </Panel>
  );
}

/**
 * The yearly cost in dollars, then that same amount against the loan and against the owner's own money. Aave shows one wallet at a time,
 * so a combined figure is not one to look for there.
 */
function CurrentCost({ now, combined }: { now: NetRateNowDto; combined: boolean }) {
  const earns = now.netUsd < 0;
  const net = formatUsdWhole(Math.abs(now.netUsd));
  const signedNet = formatUsdWhole(now.netUsd);
  const amount = earns ? "gain" : "cost";
  // Both bars use one scale, so the same dollars are the same length in each.
  const widest = Math.max(now.debtUsd, now.netWorthUsd);
  return (
    <div className="mb-5 border-b border-line pb-5">
      <dl className="flex flex-wrap items-end gap-x-5 gap-y-2">
        <Figure label="Loan interest" value={formatUsdWhole(now.interestUsd)} />
        <Operator>−</Operator>
        <Figure label="Collateral yield" value={formatUsdWhole(now.yieldUsd)} className="text-up" />
        <Operator>=</Operator>
        <Figure label={`You ${earns ? "earn" : "pay"}, per year at today's rates`} value={net} className={earns ? "text-up" : "text-down"} />
      </dl>
      <p className="mb-2.5 mt-5 text-sm text-fg-2">The same {net}, compared with two different amounts:</p>
      <div className="grid gap-3 md:grid-cols-2">
        <ShareCard
          title="Cost of the loan"
          question="What does each borrowed dollar cost me?"
          percent={now.percentOfDebt}
          calculation={`${signedNet} ÷ ${formatUsdWhole(now.debtUsd)} loan`}
          barPercent={(now.debtUsd / widest) * 100}
          caption={`Your loan, ${formatUsdWhole(now.debtUsd)}. The ${earns ? "green" : "orange"} part is the yearly ${amount}.`}
        >
          {earns ? "Below 0%, the collateral earns more than the loan costs." : "Compare it with what your LPs earn on the borrowed money."}
        </ShareCard>
        {now.percentOfNetWorth != null && now.aaveNetApyPercent != null && (
          <ShareCard
            title="Cost to your own money"
            question="How much does this take from what I own on Aave?"
            percent={now.percentOfNetWorth}
            calculation={`${signedNet} ÷ ${formatUsdWhole(now.netWorthUsd)} net worth`}
            barPercent={(now.netWorthUsd / widest) * 100}
            caption={`Your net worth, ${formatUsdWhole(now.netWorthUsd)}. Same ${amount}, ${now.netWorthUsd < now.debtUsd ? "shorter" : "longer"} bar.`}
          >
            {combined ? "For all wallets together, Aave's figure would be" : "Aave shows this as"}{" "}
            <span className="num whitespace-nowrap font-medium text-fg-2">Net APY {formatPercent(now.aaveNetApyPercent).replace("-", "−")}</span>: it
            adds compounding, and {now.aaveNetApyPercent < 0 ? "uses a minus sign because you pay" : "has no minus sign because you earn"}.
          </ShareCard>
        )}
      </div>
    </div>
  );
}

function ShareCard({
  title,
  question,
  percent,
  calculation,
  barPercent,
  caption,
  children,
}: {
  title: string;
  question: string;
  percent: number;
  calculation: string;
  barPercent: number;
  caption: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-line-strong p-3.5">
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mb-2 text-sm text-muted">{question}</p>
      <div className="num text-[28px] font-medium leading-tight">{formatPercent(percent)}</div>
      <div className="num mb-3 mt-0.5 text-[13px] text-fg-2">{calculation}</div>
      <div aria-hidden className="h-3.5 overflow-hidden rounded-[3px] bg-raised" style={{ width: `${barPercent}%` }}>
        <div className={`h-full ${percent < 0 ? "bg-up-fill" : "bg-warn-fill"}`} style={{ width: `${Math.min(100, Math.abs(percent))}%` }} />
      </div>
      <p className="mb-2.5 mt-1 text-xs text-muted">{caption}</p>
      <p className="text-xs text-faint">{children}</p>
    </div>
  );
}

function Figure({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`num mt-0.5 text-xl font-medium ${className}`}>{value}</dd>
    </div>
  );
}

function Operator({ children }: { children: string }) {
  return (
    <div aria-hidden className="text-xl text-faint">
      {children}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-muted">{label}</dt>
      <dd className="num font-medium">{value}</dd>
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
