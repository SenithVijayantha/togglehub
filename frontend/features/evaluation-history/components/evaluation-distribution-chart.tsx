"use client";
import { Cell, Pie, PieChart } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatCount } from "../model";

const config = {
  trueCount: { label: "True", color: "#059669" },
  falseCount: { label: "False", color: "#64748b" },
} satisfies ChartConfig;

function share(count: number, total: number) {
  return total > 0 ? ((count / total) * 100).toFixed(1) + "%" : "—";
}

/**
 * Donut of true and false results across recorded evaluations. It counts evaluation events, so one application
 * that evaluates a flag many times weighs heavily. It is not a measure of unique users receiving a feature.
 */
export function EvaluationDistributionChart({
  trueCount,
  falseCount,
}: {
  trueCount: number;
  falseCount: number;
}) {
  const total = trueCount + falseCount;
  const data = [
    { name: "True", key: "trueCount" as const, value: trueCount },
    { name: "False", key: "falseCount" as const, value: falseCount },
  ];
  const summary = `Evaluation result distribution: ${formatCount(trueCount)} true (${share(trueCount, total)}) and ${formatCount(falseCount)} false (${share(falseCount, total)}) of ${formatCount(total)} recorded evaluations.`;

  return (
    <div className="grid min-w-0 gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
      <div className="relative mx-auto size-48" role="img" aria-label={summary}>
        <ChartContainer config={config} className="aspect-square h-full w-full" initialDimension={{ width: 192, height: 192 }}>
          <PieChart>
            <ChartTooltip content={<ChartTooltipContent hideLabel />} />
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={56} outerRadius={84} strokeWidth={2} isAnimationActive={false}>
              <Cell fill="var(--color-trueCount)" />
              <Cell fill="var(--color-falseCount)" />
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-xl font-semibold tabular-nums">{formatCount(total)}</span>
          <span className="text-xs text-muted-foreground">recorded</span>
        </div>
      </div>
      <div className="grid gap-3 text-sm">
        <dl className="grid gap-3">
        {data.map((item) => (
          <div key={item.key} className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-[2px]"
                style={{ backgroundColor: config[item.key].color }}
              />
              {item.name} evaluations
            </dt>
            <dd className="font-mono tabular-nums">
              {formatCount(item.value)} <span className="text-muted-foreground">({share(item.value, total)})</span>
            </dd>
          </div>
        ))}
        </dl>
        <p className="text-xs text-muted-foreground">
          Shares describe recorded evaluation events. They are not the percentage of unique users who received the feature.
        </p>
      </div>
    </div>
  );
}
