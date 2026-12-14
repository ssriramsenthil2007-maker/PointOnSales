import { useMemo, useState } from 'react';
import type { StoredRecord } from '../types.ts';
import { formatINR } from '../utils/format.ts';

interface NetProfitChartProps {
  records: StoredRecord[];
  onSelectRecord?: (rec: StoredRecord) => void;
}

type ChartMode = 'comparison' | 'profit';

function formatCompactINR(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 10000000) {
    return `${sign}₹${(abs / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
  }
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  }
  if (abs >= 1000) {
    return `${sign}₹${(abs / 1000).toFixed(0)}k`;
  }
  return `${sign}₹${abs}`;
}

function formatSignedINR(value: number): string {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${formatINR(rounded)}`;
  if (rounded < 0) return `-${formatINR(Math.abs(rounded))}`;
  return formatINR(0);
}

export function NetProfitChart({ records, onSelectRecord }: NetProfitChartProps) {
  const [mode, setMode] = useState<ChartMode>('comparison');
  const [activeId, setActiveId] = useState<string | null>(null);

  const items = useMemo(() => {
    return records.slice(0, 10).map((rec) => {
      const vehiclePrice = rec.vehiclePrice ?? rec.amount ?? 0;
      const soldPrice = rec.soldPrice ?? rec.amount ?? 0;
      const netProfit = rec.netProfit ?? soldPrice - vehiclePrice;
      const marginPct =
        vehiclePrice > 0 ? Math.round((netProfit / vehiclePrice) * 1000) / 10 : 0;
      return {
        rec,
        id: rec.id,
        label: `${rec.brand.split(' ')[0]} ${rec.model}`.slice(0, 16),
        subLabel: rec.referenceNo,
        vehiclePrice,
        soldPrice,
        netProfit,
        marginPct,
      };
    });
  }, [records]);

  const activeItem = useMemo(() => {
    if (items.length === 0) return null;
    return items.find((item) => item.id === activeId) || items[0];
  }, [items, activeId]);

  const chartStats = useMemo(() => {
    let totalVehiclePrice = 0;
    let totalSoldPrice = 0;
    let totalNetProfit = 0;
    for (const item of items) {
      totalVehiclePrice += item.vehiclePrice;
      totalSoldPrice += item.soldPrice;
      totalNetProfit += item.netProfit;
    }
    return { totalVehiclePrice, totalSoldPrice, totalNetProfit };
  }, [items]);

  const svgGeometry = useMemo(() => {
    const width = Math.max(680, items.length * 112 + 120);
    const height = 250;
    const padLeft = 72;
    const padRight = 24;
    const padTop = 20;
    const padBottom = 54;
    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - padTop - padBottom;

    if (mode === 'comparison') {
      const maxVal = Math.max(
        10000,
        ...items.flatMap((d) => [d.vehiclePrice, d.soldPrice])
      );
      const niceMax = Math.ceil(maxVal * 1.12);
      const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const val = Math.round(niceMax * ratio);
        const y = padTop + plotHeight - ratio * plotHeight;
        return { val, y };
      });
      return {
        width,
        height,
        padLeft,
        padTop,
        padBottom,
        plotWidth,
        plotHeight,
        minVal: 0,
        maxVal: niceMax,
        zeroY: padTop + plotHeight,
        ticks,
      };
    }

    const rawMax = Math.max(0, ...items.map((d) => d.netProfit));
    const rawMin = Math.min(0, ...items.map((d) => d.netProfit));
    const span = Math.max(10000, rawMax - rawMin);
    const maxVal = rawMax > 0 ? Math.ceil(rawMax + span * 0.14) : 0;
    const minVal = rawMin < 0 ? Math.floor(rawMin - span * 0.14) : 0;
    const totalSpan = Math.max(10000, maxVal - minVal);
    const zeroY = padTop + (maxVal / totalSpan) * plotHeight;

    const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
      const val = Math.round(minVal + totalSpan * ratio);
      const y = padTop + ((maxVal - val) / totalSpan) * plotHeight;
      return { val, y };
    });

    return {
      width,
      height,
      padLeft,
      padTop,
      padBottom,
      plotWidth,
      plotHeight,
      minVal,
      maxVal,
      zeroY,
      ticks,
    };
  }, [items, mode]);

  if (items.length === 0) {
    return null;
  }

  const slotWidth = svgGeometry.plotWidth / items.length;
  const totalRange = Math.max(1, svgGeometry.maxVal - svgGeometry.minVal);

  return (
    <section
      aria-label="Vehicle Price and Net Profit Chart"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg mb-gutter-xl flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Vehicle Price, Sold On Price &amp; Net Profit Chart
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Comparing {items.length} visible record{items.length === 1 ? '' : 's'} • Hover or click any vehicle bar to inspect Buyer, Seller, and Profit breakdown.
          </p>
        </div>

        <div
          className="inline-flex rounded border border-light-outline-variant bg-light-surface-container-low p-0.5"
          role="tablist"
          aria-label="Chart view mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'comparison'}
            onClick={() => setMode('comparison')}
            className={
              mode === 'comparison'
                ? 'px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md'
                : 'px-gutter-md py-gutter-xs rounded text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md'
            }
          >
            Price vs Sold
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'profit'}
            onClick={() => setMode('profit')}
            className={
              mode === 'profit'
                ? 'px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md'
                : 'px-gutter-md py-gutter-xs rounded text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md'
            }
          >
            Net Profit
          </button>
        </div>
      </div>

      {/* Legend + Visible Totals */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm text-body-sm">
        <div className="flex flex-wrap items-center gap-gutter-md">
          {mode === 'comparison' ? (
            <>
              <span className="inline-flex items-center gap-1.5 font-body text-light-on-surface-variant">
                <span className="w-3 h-3 rounded-xs bg-[#64748B] inline-block" aria-hidden="true" />
                Vehicle Price
              </span>
              <span className="inline-flex items-center gap-1.5 font-body text-light-on-surface-variant">
                <span className="w-3 h-3 rounded-xs bg-light-primary inline-block" aria-hidden="true" />
                Sold On Price
              </span>
              <span className="inline-flex items-center gap-1.5 font-body text-light-on-surface-variant">
                <span className="w-3 h-3 rounded-xs bg-success inline-block" aria-hidden="true" />
                Net Profit (+)
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 font-body text-light-on-surface-variant">
                <span className="w-3 h-3 rounded-xs bg-success inline-block" aria-hidden="true" />
                Net Profit
              </span>
              <span className="inline-flex items-center gap-1.5 font-body text-light-on-surface-variant">
                <span className="w-3 h-3 rounded-xs bg-light-error inline-block" aria-hidden="true" />
                Net Loss
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md tabular-nums">
          <span className="font-body text-light-on-surface-variant">
            Vehicle Cost:{' '}
            <strong className="font-label text-light-on-surface">
              {formatINR(chartStats.totalVehiclePrice)}
            </strong>
          </span>
          <span className="font-body text-light-on-surface-variant">
            Sold On:{' '}
            <strong className="font-label text-light-primary">
              {formatINR(chartStats.totalSoldPrice)}
            </strong>
          </span>
          <span className="font-body text-light-on-surface-variant">
            Net Profit:{' '}
            <strong
              className={`font-label ${
                chartStats.totalNetProfit >= 0 ? 'text-success' : 'text-light-error'
              }`}
            >
              {formatSignedINR(chartStats.totalNetProfit)}
            </strong>
          </span>
        </div>
      </div>

      {/* Responsive Interactive SVG Chart */}
      <div className="w-full overflow-x-auto pb-1">
        <svg
          viewBox={`0 0 ${svgGeometry.width} ${svgGeometry.height}`}
          className="w-full min-w-[580px] h-auto select-none"
          role="img"
          aria-label="Interactive bar chart of Vehicle Price, Sold On Price, and Net Profit"
        >
          {/* Horizontal gridlines & Y-axis ticks */}
          {svgGeometry.ticks.map((tick, i) => (
            <g key={`tick-${i}`}>
              <line
                x1={svgGeometry.padLeft}
                y1={tick.y}
                x2={svgGeometry.width - 24}
                y2={tick.y}
                stroke={tick.val === 0 ? '#94A3B8' : '#E2E1ED'}
                strokeWidth={tick.val === 0 ? 1.5 : 1}
                strokeDasharray={tick.val === 0 ? undefined : '4 4'}
              />
              <text
                x={svgGeometry.padLeft - 10}
                y={tick.y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#434655"
                className="font-mono tabular-nums"
              >
                {formatCompactINR(tick.val)}
              </text>
            </g>
          ))}

          {/* Baseline zero line */}
          <line
            x1={svgGeometry.padLeft}
            y1={svgGeometry.zeroY}
            x2={svgGeometry.width - 24}
            y2={svgGeometry.zeroY}
            stroke="#747686"
            strokeWidth={1.5}
          />

          {/* Bars per vehicle */}
          {items.map((item, idx) => {
            const centerX = svgGeometry.padLeft + slotWidth * idx + slotWidth / 2;
            const isSelected = activeItem?.id === item.id;

            if (mode === 'comparison') {
              const barW = Math.min(28, Math.max(14, slotWidth * 0.24));
              const gap = 6;
              const vHeight = Math.max(
                2,
                (item.vehiclePrice / totalRange) * svgGeometry.plotHeight
              );
              const sHeight = Math.max(
                2,
                (item.soldPrice / totalRange) * svgGeometry.plotHeight
              );
              const vY = svgGeometry.zeroY - vHeight;
              const sY = svgGeometry.zeroY - sHeight;

              return (
                <g
                  key={item.id}
                  onMouseEnter={() => setActiveId(item.id)}
                  onClick={() => setActiveId(item.id)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <rect
                      x={svgGeometry.padLeft + slotWidth * idx + 4}
                      y={svgGeometry.padTop - 6}
                      width={slotWidth - 8}
                      height={svgGeometry.plotHeight + 48}
                      rx={8}
                      fill="#F3F2FE"
                      stroke="#C4C5D7"
                      strokeWidth={1}
                    />
                  )}

                  {/* Vehicle Price bar */}
                  <rect
                    x={centerX - barW - gap / 2}
                    y={vY}
                    width={barW}
                    height={vHeight}
                    rx={4}
                    fill="#64748B"
                    opacity={isSelected ? 1 : 0.86}
                  />

                  {/* Sold On Price bar */}
                  <rect
                    x={centerX + gap / 2}
                    y={sY}
                    width={barW}
                    height={sHeight}
                    rx={4}
                    fill="#0037B0"
                    opacity={isSelected ? 1 : 0.9}
                  />

                  {/* Net Profit / Loss label above tallest bar */}
                  <text
                    x={centerX}
                    y={Math.min(vY, sY) - 6}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill={item.netProfit >= 0 ? '#15803D' : '#BA1A1A'}
                    className="font-mono tabular-nums"
                  >
                    {item.netProfit >= 0 ? '+' : ''}
                    {formatCompactINR(item.netProfit)}
                  </text>

                  {/* X-axis label */}
                  <text
                    x={centerX}
                    y={svgGeometry.height - 28}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={isSelected ? '700' : '600'}
                    fill={isSelected ? '#0037B0' : '#1A1B23'}
                  >
                    {item.label}
                  </text>
                  <text
                    x={centerX}
                    y={svgGeometry.height - 13}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#434655"
                    className="font-mono"
                  >
                    {item.subLabel}
                  </text>
                </g>
              );
            }

            // Net Profit mode
            const barW = Math.min(42, Math.max(20, slotWidth * 0.42));
            const barH = Math.max(
              3,
              (Math.abs(item.netProfit) / totalRange) * svgGeometry.plotHeight
            );
            const barY =
              item.netProfit >= 0
                ? svgGeometry.zeroY - barH
                : svgGeometry.zeroY;
            const fill = item.netProfit >= 0 ? '#15803D' : '#BA1A1A';

            return (
              <g
                key={item.id}
                onMouseEnter={() => setActiveId(item.id)}
                onClick={() => setActiveId(item.id)}
                className="cursor-pointer"
              >
                {isSelected && (
                  <rect
                    x={svgGeometry.padLeft + slotWidth * idx + 4}
                    y={svgGeometry.padTop - 6}
                    width={slotWidth - 8}
                    height={svgGeometry.plotHeight + 48}
                    rx={8}
                    fill="#F3F2FE"
                    stroke="#C4C5D7"
                    strokeWidth={1}
                  />
                )}

                <rect
                  x={centerX - barW / 2}
                  y={barY}
                  width={barW}
                  height={barH}
                  rx={4}
                  fill={fill}
                  opacity={isSelected ? 1 : 0.88}
                />

                <text
                  x={centerX}
                  y={item.netProfit >= 0 ? barY - 6 : barY + barH + 13}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill={fill}
                  className="font-mono tabular-nums"
                >
                  {item.netProfit >= 0 ? '+' : ''}
                  {formatCompactINR(item.netProfit)}
                </text>

                <text
                  x={centerX}
                  y={svgGeometry.height - 28}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isSelected ? '700' : '600'}
                  fill={isSelected ? '#0037B0' : '#1A1B23'}
                >
                  {item.label}
                </text>
                <text
                  x={centerX}
                  y={svgGeometry.height - 13}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#434655"
                  className="font-mono"
                >
                  {item.subLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Vehicle Breakdown Strip */}
      {activeItem && (
        <div className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-md grid grid-cols-2 md:grid-cols-6 gap-gutter-sm items-center">
          <div className="col-span-2">
            <p className="font-mono text-mono-sm text-light-primary">
              {activeItem.rec.referenceNo}
            </p>
            <p className="font-headline text-title-md text-light-on-surface">
              {activeItem.rec.year} {activeItem.rec.brand} {activeItem.rec.model}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant truncate">
              Buyer: {activeItem.rec.buyerName || activeItem.rec.customerName || '—'}
              {activeItem.rec.sellerName ? ` • Seller: ${activeItem.rec.sellerName}` : ''}
            </p>
          </div>

          <div>
            <p className="font-body text-body-sm text-light-on-surface-variant">Vehicle Price</p>
            <p className="font-headline text-title-md text-light-on-surface tabular-nums">
              {formatINR(activeItem.vehiclePrice)}
            </p>
          </div>

          <div>
            <p className="font-body text-body-sm text-light-on-surface-variant">Sold On Price</p>
            <p className="font-headline text-title-md text-light-primary tabular-nums">
              {formatINR(activeItem.soldPrice)}
            </p>
          </div>

          <div>
            <p className="font-body text-body-sm text-light-on-surface-variant">Net Profit</p>
            <p
              className={`font-headline text-title-md tabular-nums ${
                activeItem.netProfit >= 0 ? 'text-success' : 'text-light-error'
              }`}
            >
              {formatSignedINR(activeItem.netProfit)}
              {activeItem.vehiclePrice > 0 ? (
                <span className="font-body text-body-sm ml-1">
                  ({activeItem.marginPct > 0 ? '+' : ''}
                  {activeItem.marginPct}%)
                </span>
              ) : null}
            </p>
          </div>

          <div className="flex justify-start md:justify-end">
            {onSelectRecord && (
              <button
                type="button"
                onClick={() => onSelectRecord(activeItem.rec)}
                className="motion-btn px-gutter-md py-gutter-xs min-h-[38px] rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-label-md hover:border-light-primary"
              >
                Inspect Record
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
