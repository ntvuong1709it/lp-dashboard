export type Chain = "Base" | "Ethereum" | "Solana" | "Robinhood";
export type Protocol =
  | "UniswapV3"
  | "AerodromeSlipstream"
  | "UniswapV4"
  | "OrcaWhirlpool"
  | "RaydiumClmm"
  | "MeteoraDlmm";
export type PositionStatus = "Open" | "Closed";
export type PositionEventType =
  | "IncreaseLiquidity"
  | "DecreaseLiquidity"
  | "Collect"
  | "RewardClaim";

export interface WatchedAddress {
  address: string;
  chainFamily: "Evm" | "Solana";
  /** The name saved with the wallet; empty when there is none. */
  label: string;
}

export interface AuthStatus {
  /** True until a password exists (or after a reset): the page asks for a new password. */
  setupRequired: boolean;
  authenticated: boolean;
}

export interface TokenDto {
  address: string;
  symbol: string;
  decimals: number;
}

/** Prices are token0 denominated in token1. */
export interface RangeDto {
  priceLower: number;
  priceUpper: number;
  priceCurrent: number | null;
  inRange: boolean | null;
  distanceToLowerPercent: number | null;
  distanceToUpperPercent: number | null;
}

export interface PositionMetrics {
  deposited0: number;
  deposited1: number;
  withdrawn0: number;
  withdrawn1: number;
  collectedFee0: number;
  collectedFee1: number;
  depositedUsd: number;
  withdrawnUsd: number;
  collectedFeesUsd: number;
  uncollectedFeesUsd: number;
  claimedRewardsUsd: number;
  pendingRewardsUsd: number;
  claimedRewardAmount: number;
  rewardPriceUsd: number | null;
  feesEarnedUsd: number;
  currentValueUsd: number;
  gasUsd: number;
  pnlUsd: number;
  pnlPercent: number | null;
  hodlValueUsd: number;
  impermanentLossUsd: number;
  pnlVsHodlUsd: number;
  feeAprPercent: number | null;
  ageDays: number | null;
  hasMissingPrices: boolean;
  hasEstimatedPrices: boolean;
}

/**
 * Measured from snapshots (the real pool tick); time without snapshots is estimated from the tick implied by
 * historical token prices, so `estimatedHours > 0` means the percentage is partly an estimate.
 */
export interface TimeInRangeDto {
  percent: number;
  measuredHours: number;
  estimatedHours: number;
  /** measuredHours + estimatedHours */
  trackedHours: number;
  spanHours: number;
  /** Estimated hours whose inferred tick was close enough to a range edge that the in/out call could be wrong. */
  uncertainHours: number;
  /** The result if every uncertain stretch were out of range / in range. */
  percentLow: number;
  percentHigh: number;
  confidence: "High" | "Medium" | "Low";
}

export interface PortfolioHistoryPoint {
  timestamp: string;
  valueUsd: number;
  unclaimedUsd: number;
  positionCount: number;
  /** At least one position's value here is reconstructed from events and prices, not measured. */
  estimated: boolean;
}

export interface PositionDto {
  id: number;
  chain: Chain;
  protocol: Protocol;
  tokenId: string;
  owner: string;
  status: PositionStatus;
  isStaked: boolean;
  poolAddress: string | null;
  fee: number | null;
  tickSpacing: number | null;
  token0: TokenDto | null;
  token1: TokenDto | null;
  tickLower: number;
  tickUpper: number;
  currentTick: number | null;
  range: RangeDto | null;
  openedAt: string | null;
  closedAt: string | null;
  amount0: number;
  amount1: number;
  uncollected0: number;
  uncollected1: number;
  pendingReward: number;
  rewardTokenSymbol: string | null;
  price0Usd: number | null;
  price1Usd: number | null;
  valuedAt: string | null;
  metrics: PositionMetrics;
  /** Null until at least two snapshots exist for the position. */
  timeInRange: TimeInRangeDto | null;
  /** Cached risk verdict of the position's pool and tokens; null until something was checked. */
  risk: RiskSummaryDto | null;
}

export interface PositionEventDto {
  id: number;
  type: PositionEventType;
  txHash: string;
  blockNumber: number;
  timestamp: string;
  amount0: number;
  amount1: number;
  principal0: number;
  principal1: number;
  fee0: number;
  fee1: number;
  rewardTokenSymbol: string | null;
  rewardAmount: number;
  price0Usd: number | null;
  price1Usd: number | null;
  rewardPriceUsd: number | null;
  valueUsd: number | null;
  gasUsd: number | null;
}

/** A position event with enough context to list it across positions. */
export interface ActivityEventDto {
  positionId: number;
  chain: Chain;
  protocol: Protocol;
  tokenId: string;
  pair: string;
  event: PositionEventDto;
}

export interface PositionDetailDto {
  position: PositionDto;
  events: PositionEventDto[];
}

export interface PortfolioSummaryDto {
  openCount: number;
  closedCount: number;
  currentValueUsd: number;
  depositedUsd: number;
  feesEarnedUsd: number;
  uncollectedFeesUsd: number;
  pendingRewardsUsd: number;
  pnlUsd: number;
  pnlVsHodlUsd: number;
  impermanentLossUsd: number;
  gasUsd: number;
  hasMissingPrices: boolean;
}

export interface SnapshotPointDto {
  timestamp: string;
  valueUsd: number;
  valueWithFeesUsd: number;
  hodlValueUsd: number;
  price0Usd: number | null;
  price1Usd: number | null;
  currentTick: number;
}

export interface FeeClaimItemDto {
  positionId: number;
  tokenId: string;
  protocol: Protocol;
  pair: string;
  type: PositionEventType;
  txHash: string;
  timestamp: string;
  fee0: number;
  fee1: number;
  token0Symbol: string | null;
  token1Symbol: string | null;
  rewardAmount: number;
  rewardTokenSymbol: string | null;
  feesUsd: number;
  rewardsUsd: number;
  totalUsd: number;
  gasUsd: number;
  hasMissingPrices: boolean;
}

/** One token's share of a day's earnings: swap fees in a pool token, or the reward (gauge emission) token. */
export interface TokenEarningDto {
  symbol: string;
  address: string | null;
  kind: "fee" | "reward";
  amount: number;
  usd: number;
}

export interface DailyEarningsDto {
  date: string;
  feesUsd: number;
  rewardsUsd: number;
  totalUsd: number;
  hasMissingPrices: boolean;
  tokens: TokenEarningDto[];
}

/** The 7 and 30 day windows end yesterday; month to date includes today. */
export interface PositionEarningsDto {
  positionId: number;
  tokenId: string;
  protocol: Protocol;
  pair: string;
  status: PositionStatus;
  yesterdayUsd: number;
  last7Usd: number;
  last30Usd: number;
  mtdUsd: number;
  allTimeUsd: number;
  lastEarnedDate: string | null;
  owner: string;
}

export interface WeeklyClaimsDto {
  weekStart: string;
  feesUsd: number;
  rewardsUsd: number;
  totalUsd: number;
  claimCount: number;
  items: FeeClaimItemDto[];
}

export type SyncStage =
  | "FetchingLatestBlock"
  | "DiscoveringPositions"
  | "FetchingEvents"
  | "SyncingPositions"
  | "Saving";

export type SyncTaskState =
  | "Pending"
  | "Running"
  | "Succeeded"
  | "CompletedWithErrors"
  | "Failed";

export interface SyncTaskStatus {
  chain: Chain;
  protocol: Protocol;
  /** Set for a lending market read (e.g. "Aave v3"); `protocol` is then not meaningful. */
  market: string | null;
  owner: string;
  /** Set for partial runs (one wallet, one position, rescan); null for a full sync. */
  scope: string | null;
  state: SyncTaskState;
  stage: SyncStage | null;
  detail: string | null;
  detailDone: number;
  detailTotal: number;
  positionsDone: number;
  positionsTotal: number;
  percent: number;
  startedAt: string | null;
  finishedAt: string | null;
  errors: string[];
}

export interface RecentSyncError {
  at: string;
  message: string;
}

/** What a manual sync covers; omit everything for a full sync. */
export interface SyncRequestBody {
  owner?: string;
  chain?: Chain;
  protocol?: Protocol;
  tokenId?: string;
  fromBlock?: number;
}

export interface TickerPriceDto {
  symbol: string;
  priceUsd: number;
  change24hPercent: number | null;
}

export interface TickerDto {
  prices: TickerPriceDto[];
  fetchedAt: string;
}

export interface HealthDto {
  status: "Healthy" | "Degraded" | "Unhealthy";
  databaseOk: boolean;
  providers: string[];
  isSyncing: boolean;
  lastSyncFinishedAt: string | null;
  lastSyncErrorCount: number;
  backupEnabled: boolean;
}

/** One day of the net Aave rate, in percent per year of the debt. All null when the day could not be worked out. */
export interface NetRatePointDto {
  date: string;
  loanPercent: number | null;
  offsetPercent: number | null;
  netPercent: number | null;
}

/**
 * What the Aave loans cost per year at the balances and rates of the last sync. Without compounding and above zero when you pay,
 * except aaveNetApyPercent, which is as Aave shows it: compounded, and below zero when you pay.
 */
export interface NetRateNowDto {
  interestUsd: number;
  yieldUsd: number;
  netUsd: number;
  debtUsd: number;
  netWorthUsd: number;
  percentOfDebt: number;
  /** Null, like aaveNetApyPercent, when there is no net worth. */
  percentOfNetWorth: number | null;
  aaveNetApyPercent: number | null;
}

export interface NetRateHistoryDto {
  /** Null without debt or when a price is missing. */
  now: NetRateNowDto | null;
  averagePercent: number | null;
  lowestPercent: number | null;
  highestPercent: number | null;
  /** Some stored day has a rate, also outside the days shown. */
  hasHistory: boolean;
  points: NetRatePointDto[];
}

export interface DatabaseDto {
  /** Null when the size is not known (any database but SQLite). */
  sizeBytes: number | null;
}

export interface SyncStatus {
  isRunning: boolean;
  isQueued: boolean;
  percent: number;
  lastStartedAt: string | null;
  lastFinishedAt: string | null;
  configuredProviders: string[];
  tasks: SyncTaskStatus[];
  lastErrors: string[];
  recentErrors: RecentSyncError[];
}

export interface ProblemDetails {
  title?: string;
  detail?: string;
  status?: number;
  code?: string;
}

export interface PnlHistoryDto {
  points: { timestamp: string; cumulativePnlUsd: number }[];
  months: { month: string; netPnlUsd: number }[];
}

export interface PoolDto {
  id: string;
  chain: Chain;
  protocol: Protocol;
  symbol: string;
  token0: string;
  token1: string;
  feePercent: number | null;
  tickSpacing: number | null;
  tvlUsd: number;
  volume1dUsd: number | null;
  volume7dAvgUsd: number | null;
  /** Swap fees paid over the last 7 days (7-day volume × fee). */
  fees7dUsd: number | null;
  volumeToTvl: number | null;
  feeApr1d: number | null;
  feeApr7d: number | null;
  rewardApr: number | null;
  held: boolean;
  /** Half-width of your open position in this pool, as if centred on the price. */
  myHalfWidthPercent: number | null;
  /** Cached risk verdict of the pool's tokens (and of the pool once opened); null until something was checked. */
  risk: RiskSummaryDto | null;
  starred: boolean;
}

export interface PoolListDto {
  pools: PoolDto[];
  total: number;
  fetchedAt: string;
}

export interface PoolEstimateDto {
  poolId: string;
  basis: "30d" | "7d" | "24h";
  volatility: number;
  referenceHalfWidthPercent: number;
  concentration: number;
  timeInRange: number;
  apr: number;
  aprLow: number;
  aprHigh: number;
  feesUsd: number;
  depositSharePercent: number;
  rewardApr: number | null;
  priceCurrent: number;
  priceLower: number;
  priceUpper: number;
  feesPercentOfCapital: number;
  breakEvenDownPercent: number | null;
  breakEvenUpPercent: number | null;
  history: PoolHistoryDto;
  alternatives: PoolAlternativeDto[];
}

export interface PoolHistoryDto {
  daysInRange: number;
  days: number;
  firstExitDay: number | null;
  lowPercent: number;
  highPercent: number;
}

/** One day of a pool's history. Fees and volume are derived from TVL and the fee APR, not measured. */
export interface PoolHistoryPointDto {
  /** yyyy-MM-dd */
  date: string;
  tvlUsd: number;
  feeApr: number | null;
  rewardApr: number | null;
  feesUsd: number | null;
  volumeUsd: number | null;
}

export interface PoolHistorySeriesDto {
  poolId: string;
  feePercent: number | null;
  points: PoolHistoryPointDto[];
  /** Mean fee APR of the days that have one; null with fewer than 10. */
  apr30d: number | null;
  fees7dUsd: number | null;
  fees30dUsd: number | null;
  volume30dUsd: number | null;
  /**
   * Set when the pool's TVL was read on-chain instead of from the data source: the TVL now, and the one the source
   * reports. The daily series is the source's own, so days where it differs from the chain are off by that gap.
   */
  tvlUsd?: number | null;
  sourceTvlUsd?: number | null;
}

export interface PoolAlternativeDto {
  id: string;
  protocol: Protocol;
  feePercent: number | null;
  tickSpacing: number | null;
  tvlUsd: number;
  apr: number;
  isSelected: boolean;
}

export type AssetClass = "Stablecoin" | "Ether" | "Bitcoin" | "Other";

export interface TokenExposureDto {
  symbol: string;
  assetClass: AssetClass;
  amount: number;
  valueUsd: number;
  unclaimedUsd: number;
  totalUsd: number;
}

export interface AssetClassExposureDto {
  assetClass: AssetClass;
  valueUsd: number;
  unclaimedUsd: number;
  totalUsd: number;
}

export interface PortfolioExposureDto {
  totalUsd: number;
  tokens: TokenExposureDto[];
  classes: AssetClassExposureDto[];
  hasMissingPrices: boolean;
}

export interface RewardTokenSummaryDto {
  symbol: string;
  address: string | null;
  claimCount: number;
  firstClaimAt: string | null;
  lastClaimAt: string | null;
  claimedAmount: number;
  claimedUsd: number;
  averageClaimPriceUsd: number | null;
  currentPriceUsd: number | null;
  claimedValueNowUsd: number | null;
  changeSinceClaimUsd: number | null;
  changeSinceClaimPercent: number | null;
  pendingAmount: number;
  pendingUsd: number | null;
  hasEstimatedPrices: boolean;
  hasMissingPrices: boolean;
}

export interface PortfolioInsightsDto {
  exposure: PortfolioExposureDto;
  rewards: RewardTokenSummaryDto[];
}

export interface TrailingAprDto {
  days: number;
  totalAprPercent: number;
  swapFeeAprPercent: number;
  earnedUsd: number;
  averageCapitalUsd: number;
}

export interface PoolComparisonDto {
  poolAprPercent: number;
  /** "30d", "7d", "24h", or "now" for a spot emission rate. */
  poolBasis: string;
  positionAprPercent: number;
  /** "30d", "7d" or "lifetime". */
  positionBasis: string;
  /** Which side of the pool's income was compared. */
  incomeKind: "fees" | "rewards";
  ratio: number;
}

export interface HodlBreakEvenDto {
  /** LP minus HODL today; negative means holding would have been better. */
  gapUsd: number;
  dailyEarningsUsd: number;
  /** "30d", "lifetime", "mixed" or "none". */
  rateBasis: string;
  /** 0 when already ahead; null when the gap never closes at this rate. */
  daysToBreakEven: number | null;
}

export interface PositionPerformanceDto {
  positionId: number;
  inRangeAprPercent: number | null;
  apr7d: TrailingAprDto | null;
  apr30d: TrailingAprDto | null;
  vsPool: PoolComparisonDto | null;
  breakEven: HodlBreakEvenDto | null;
}

export interface PortfolioPerformanceDto {
  positions: PositionPerformanceDto[];
  portfolio: HodlBreakEvenDto | null;
}

// ---- Borrow (loans against LP collateral) ----

export type CoverageStatus = "NoDebt" | "Shortfall" | "Thin" | "Covered";
export type RiskLevel = "Ok" | "Warn" | "Critical";
export type RepayMode = "None" | "Surplus" | "Shortfall";
export type TrendEventKind =
  | "CollateralAdded"
  | "CollateralRemoved"
  | "Borrowed"
  | "Repaid";

export interface AssetOptionDto {
  symbol: string;
  priceKey: string;
  stable: boolean;
}

export interface TermDto {
  effectiveFrom: string;
  principal: number;
  aprPercent: number;
}

export interface CollateralRowDto {
  effectiveFrom: string;
  amount: number;
}

export interface ManualLoanDto {
  id: number;
  owner: string;
  label: string;
  platform: string | null;
  assetSymbol: string;
  assetPriceKey: string | null;
  collateralSymbol: string | null;
  collateralPriceKey: string | null;
  marginCallLtvPercent: number | null;
  liquidationLtvPercent: number | null;
  closedOn: string | null;
  terms: TermDto[];
  collateral: CollateralRowDto[];
}

export interface LoanCostDto {
  perDayUsd: number;
  perWeekUsd: number;
  perMonthUsd: number;
  perYearUsd: number;
}

export interface LoanRiskDto {
  kind: "HealthFactor" | "Ltv" | "None";
  value: number | null;
  level: RiskLevel;
  dropToLiquidationPercent: number | null;
  liquidationLtvPercent: number | null;
  marginCallLtvPercent: number | null;
}

export interface LoanDto {
  key: string;
  kind: "aave" | "manual";
  source: string;
  label: string;
  owner: string;
  debtSymbol: string;
  manualId: number | null;
  debtTokens: number;
  debtUsd: number;
  aprPercent: number;
  interestInWindowUsd: number;
  cost: LoanCostDto;
  collateralUsd: number | null;
  collateralRatio: number | null;
  collateralRatioChange: number | null;
  risk: LoanRiskDto;
  hasMissingPrices: boolean;
}

export interface CoverageDto {
  lpFeesUsd: number;
  lpRewardsUsd: number;
  supplyYieldUsd: number;
  interestUsd: number;
  gasUsd: number;
  lpIncomeUsd: number;
  netCarryUsd: number;
  ratio: number | null;
  status: CoverageStatus;
}

export interface RunRateDto {
  interestPerDayUsd: number;
  incomePerDayUsd: number;
  lpFeesAndRewardsPerDayUsd: number;
  openPositionValueUsd: number;
  requiredLpAprPercent: number | null;
  currentLpAprPercent: number | null;
}

export interface WalletCostsDto {
  owner: string;
  loanKeys: string[];
  subtotal: LoanCostDto;
}

export interface CostsDto {
  wallets: WalletCostsDto[];
  total: LoanCostDto;
  /** LP fees and rewards at the last 7 days' pace. */
  lpIncomeAtPace: LoanCostDto;
  /** Aave supply yield at today's balances and supply rates. */
  supplyYieldAtRate: LoanCostDto;
  /** LP income plus supply yield. */
  incomeAtPace: LoanCostDto;
  leftOver: LoanCostDto;
}

export interface RepayDto {
  mode: RepayMode;
  amountUsd: number;
  loanLabel: string | null;
  aprPercent: number;
  savingPerYearUsd: number;
}

export interface TrendHeadlineDto {
  collateralUsd: number;
  debtUsd: number;
  ratioNow: number | null;
  ratioStart: number | null;
  ltvPercentNow: number | null;
  excludedLoans: string[];
}

export interface BorrowSummaryDto {
  from: string;
  to: string;
  days: number;
  hasLoans: boolean;
  coverage: CoverageDto;
  runRate: RunRateDto;
  costs: CostsDto;
  worstRisk: LoanRiskDto | null;
  worstRiskLabel: string | null;
  repay: RepayDto;
  trend: TrendHeadlineDto;
  dataQuality: { hasMissingPrices: boolean; missingPriceKeys: string[]; historyNotes: string[] };
}

export interface DailyCoverageDto {
  date: string;
  feesUsd: number;
  rewardsUsd: number;
  supplyYieldUsd: number;
  interestUsd: number;
  gasUsd: number;
  netUsd: number;
}

export interface TrendPointDto {
  date: string;
  collateralUsd: number;
  debtUsd: number;
  ratio: number | null;
  ltvPercent: number | null;
}

export interface TrendEventDto {
  date: string;
  kind: TrendEventKind;
  usd: number;
  label: string;
}

export interface CollateralHistoryDto {
  points: TrendPointDto[];
  events: TrendEventDto[];
  warnRatio: number | null;
  liquidationRatio: number | null;
  excludedLoans: string[];
}

export interface ChangesDto {
  from: string;
  to: string;
  collateralStartUsd: number;
  priceMovesUsd: number;
  depositsUsd: number;
  supplyYieldUsd: number;
  collateralEndUsd: number;
  debtStartUsd: number;
  interestUsd: number;
  borrowedUsd: number;
  debtPriceMovesUsd: number;
  debtEndUsd: number;
  ratioStart: number | null;
  ratioEnd: number | null;
}

// ---- Enter-pool planner (POST /api/pools/{id}/entry-plan) ----

export interface PoolTokenDto {
  address: string;
  symbol: string;
  decimals: number;
}

/** The pool as the chain reports it. Tokens are in the pool's own order, which can differ from the pool list's. */
export interface PoolStateDto {
  poolId: string;
  poolAddress: string;
  protocol: Protocol;
  token0: PoolTokenDto;
  token1: PoolTokenDto;
  feePercent: number | null;
  tickSpacing: number;
  tvlUsd: number;
  sqrtPriceX96: string;
  tick: number;
  /** Token1 per token0. */
  poolPrice: number;
  usd0: number;
  usd1: number;
  pricesAsOf: string;
  readAt: string;
}

export interface SnappedRangeDto {
  tickLower: number;
  tickUpper: number;
  priceLower: number;
  priceUpper: number;
  lowerPercent: number;
  upperPercent: number;
  tickWidth: number;
}

export type SwapSide = "None" | "SellToken0" | "SellToken1";

export interface EntryAmountsDto {
  side: SwapSide;
  swapAmountIn: number;
  swapProceeds: number;
  swapNotionalUsd: number;
  swapCostUsd: number;
  gasUsd: number;
  entryCostUsd: number;
  amount0: number;
  amount1: number;
  amount0Usd: number;
  amount1Usd: number;
  valueUsd: number;
  startValueUsd: number;
  token0Share: number;
  token1Share: number;
  liquidity: number;
  deposit0: number;
  deposit1: number;
  dustUsd: number;
  swapShareOfTvl: number | null;
  swapShareWarning: boolean;
}

export type HedgeInstrument = "PerpShort" | "BorrowAndSell";
export type HedgedLegs = "None" | "Token0" | "Token1" | "Both";

export interface ShortLegDto {
  token: 0 | 1;
  amount: number;
  notionalUsd: number;
  atLowerBound: number;
  atUpperBound: number;
  notionalAtLowerBoundUsd: number;
  notionalAtUpperBoundUsd: number;
  rehedgeIfDown: number;
  rehedgeIfUp: number;
  liquidationPriceUsd: number | null;
}

export interface HedgeScenarioDto {
  movePct: number;
  poolPrice: number;
  daysInRange: number;
  feesUsd: number;
  priceEffectUsd: number;
  hedgePnlUsd: number;
  hedgeCostUsd: number;
  entryCostUsd: number;
  noHedgeNetUsd: number;
  hedgedNetUsd: number;
}

export interface HedgePlanDto {
  legs: HedgedLegs;
  instrument: HedgeInstrument;
  ratio: number;
  shorts: ShortLegDto[];
  notionalUsd: number;
  /** Positive: the hedge earns this per day. Negative: it costs. */
  carryPerDayUsd: number;
  tradingFeesUsd: number;
  hedgeCostUsd: number;
  marginUsd: number;
  capitalUsedUsd: number;
  liquidationMovePct: number | null;
  liquidationPoolPrice: number | null;
  liquidatesBeforeRangeTop: boolean;
  feesUsd: number;
  unhedgedApr: number;
  hedgedNetApr: number;
  lowerBoundMovePct: number;
  upperBoundMovePct: number;
  scenarios: HedgeScenarioDto[];
  noHedgeMinUsd: number;
  noHedgeMaxUsd: number;
  hedgedMinUsd: number;
  hedgedMaxUsd: number;
}

export interface EntryPlanDto {
  pool: PoolStateDto;
  range: SnappedRangeDto;
  requestedLowerPercent: number | null;
  requestedUpperPercent: number | null;
  priceInRange: boolean;
  entry: EntryAmountsDto;
  swapSellToken: string | null;
  swapBuyToken: string | null;
  swapCostPct: number;
  gasUsd: number;
  incomeBasis: "fees" | "emissions";
  incomeAprPct: number;
  hedge: HedgePlanDto | null;
}

export interface EntryPlanRequest {
  lowerPercent: number;
  upperPercent: number;
  budgetUsd?: number;
  holdings?: { token: string; amount: number }[];
  /** A token address of the pool, or "split". */
  paysWith?: string;
  swapCostPct: number;
  gasUsd: number;
  incomeAprPct: number;
  incomeBasis: "fees" | "emissions";
  hedge?: {
    instrument: "perp" | "borrow";
    /** 0 to 1. */
    ratio: number;
    ratePct: number;
    leverage: number;
    openFeePct: number;
  };
}

export interface WalletBalancesDto {
  owner: string;
  chain: Chain;
  nativeRaw: string | null;
  balances: { token: string; raw: string | null }[];
}

/* ---------- risk screen ---------- */

export type VerdictLevel = "NotChecked" | "Partial" | "Green" | "Yellow" | "Red";
export type RiskSeverity = "Info" | "Yellow" | "Red";

export interface RiskFindingDto {
  code: string;
  severity: RiskSeverity;
  title: string;
  /** The numbers behind the finding. */
  evidence: string;
  source: string;
  /** The address the finding is about, when there is one. */
  subject: string | null;
  link: string | null;
}

export interface RiskSourceDto {
  name: string;
  displayName: string;
  required: boolean;
  answered: boolean;
  /** Why it did not answer. */
  detail: string | null;
}

export interface RiskLinksDto {
  explorer: string | null;
  honeypot: string | null;
  dexScreener: string | null;
}

/** The verdict in the smallest form a table row needs; read from the cache, never triggers a check. */
export interface RiskSummaryDto {
  level: VerdictLevel;
  checksRun: number;
  checksTotal: number;
  checkedAt: string | null;
  /** Titles of the worst findings, for the tooltip. */
  top: string[];
}

export interface TokenRiskDto {
  chain: Chain;
  address: string;
  symbol: string | null;
  level: VerdictLevel;
  checksRun: number;
  checksTotal: number;
  checkedAt: string;
  trusted: boolean;
  findings: RiskFindingDto[];
  sources: RiskSourceDto[];
  links: RiskLinksDto;
  /** When the next forced re-check is allowed; null when it already is. */
  recheckAvailableAt: string | null;
}

export interface PoolRiskDto {
  poolId: string;
  poolAddress: string;
  level: VerdictLevel;
  checksRun: number;
  checksTotal: number;
  checkedAt: string;
  findings: RiskFindingDto[];
  sources: RiskSourceDto[];
  token0: TokenRiskDto;
  token1: TokenRiskDto;
  links: RiskLinksDto;
  recheckAvailableAt: string | null;
}

export interface RiskHeldRowDto {
  address: string;
  symbol: string;
  /** "held" and/or "starred". */
  reasons: string[];
  risk: RiskSummaryDto | null;
}

export interface RiskChangeDto {
  kind: "Token" | "Pool";
  subject: string;
  symbol: string | null;
  at: string;
  level: VerdictLevel;
  description: string;
  isWorse: boolean;
}

// ---- Market watch ----

export type MarketSourceStatus = "ok" | "stale" | "unavailable";

export interface MarketSourcesDto {
  calendar: MarketSourceStatus;
  earnings: MarketSourceStatus;
  headlines: MarketSourceStatus;
  fearGreed: MarketSourceStatus;
  premium: MarketSourceStatus;
}

export type PremiumZone = "SellingHard" | "SellingABit" | "Flat" | "BuyingABit" | "BuyingHard";

/** A zone's range in percent on the gauge. The bands run from -0.30 to +0.30 without a gap. */
export interface PremiumBandDto {
  zone: PremiumZone;
  from: number;
  to: number;
}

export interface PremiumReadingDto {
  /** Rounded to 2 decimals; the zone comes from this rounded value. */
  percent: number;
  zone: PremiumZone;
}

/** The average of one UTC day; today's is of the hours so far. */
export interface PremiumDayDto {
  /** The UTC day, as 2026-11-18. */
  day: string;
  percent: number;
  zone: PremiumZone;
}

/** Coinbase's Bitcoin price against Binance's, both in dollars, in percent. Above zero, US buyers are paying more. */
export interface PremiumDto {
  bands: PremiumBandDto[];
  /** Oldest first, up to 30 UTC days; a day with no data is left out. */
  days: PremiumDayDto[];
  /** The average of the last 24 hours (rolling). */
  today: PremiumReadingDto;
  /** The last full UTC day; null when under half its hours exist. */
  yesterday: PremiumReadingDto | null;
  /** The last 7 days and 30 days; null when too few hours exist. */
  week: PremiumReadingDto | null;
  month: PremiumReadingDto | null;
  /** The newest hour used. */
  asOf: string;
}

export type FearGreedZone = "ExtremeFear" | "Fear" | "Neutral" | "Greed" | "ExtremeGreed";

/** Both ends included. The bands cover 0 to 100 without a gap. */
export interface FearGreedBandDto {
  zone: FearGreedZone;
  from: number;
  to: number;
}

export interface FearGreedDayDto {
  /** The UTC day of the reading, as 2026-11-18. */
  day: string;
  value: number;
  zone: FearGreedZone;
}

/** The crypto Fear and Greed index (0 to 100). */
export interface FearGreedDto {
  bands: FearGreedBandDto[];
  /** Oldest first. */
  days: FearGreedDayDto[];
  /** The newest reading; it is the reading of its own day, which may be yesterday where the viewer already is on the next day. */
  today: FearGreedDayDto;
  /** 1, 7 and 30 days before `today`; null when that day is missing. */
  yesterday: FearGreedDayDto | null;
  lastWeek: FearGreedDayDto | null;
  lastMonth: FearGreedDayDto | null;
}

export type MarketImpact = "High" | "Medium";
export type MarketTag = "RiskOn" | "RiskOff" | "Neutral";

export interface MarketEventDto {
  id: string;
  at: string;
  /** Earnings only: "Before open", "After close" or "Time not set". */
  timing: string | null;
  name: string;
  category: "Macro" | "Earnings";
  impact: MarketImpact;
  previous: string | null;
  forecast: string | null;
  actual: string | null;
  tag: MarketTag | null;
  /** The numbers behind the tag. */
  reason: string | null;
}

export interface HeadlineDto {
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  /** The picture the feed attaches to the story, if it has one (https only). */
  imageUrl: string | null;
}

export type MarketBufferLevel = "Comfortable" | "Thin" | "Tight";
export type MarketStressStatus = "Ok" | "Watch" | "MarginCall" | "Liquidation";

export interface MarketStressRowDto {
  fallPercent: number;
  /** LTV percent or health factor after the fall. */
  value: number;
  status: MarketStressStatus;
  addCollateralUsd: number;
}

export interface MarketLoanStressDto {
  kind: "Ltv" | "HealthFactor";
  value: number;
  dropToLiquidationPercent: number;
  buffer: MarketBufferLevel;
  marginCallLtvPercent: number | null;
  liquidationLtvPercent: number | null;
  collateralUsd: number;
  debtUsd: number;
  rows: MarketStressRowDto[];
}

export interface MarketLoanDto {
  loanLabel: string;
  stress: MarketLoanStressDto;
}

export interface MarketWatchDto {
  updatedAt: string;
  sources: MarketSourcesDto;
  upcoming: MarketEventDto[];
  happened: MarketEventDto[];
  headlines: HeadlineDto[];
  loan: MarketLoanDto | null;
  /** Null exactly when `sources.fearGreed` is "unavailable". */
  fearGreed: FearGreedDto | null;
  /** Null exactly when `sources.premium` is "unavailable". */
  premium: PremiumDto | null;
}
