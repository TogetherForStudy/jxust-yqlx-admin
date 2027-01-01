import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  BarController, BarElement, CategoryScale, Chart, Filler,
  LinearScale, LineController, LineElement, PointElement,
} from "chart.js";
import { format, formatBytes, formatQps } from "./format";
import type { TrendPoint } from "./trend-data";

Chart.register(BarController, BarElement, CategoryScale, LinearScale, LineController, LineElement, PointElement, Filler);

export type Series = {
  key: keyof TrendPoint["values"];
  label: string;
  color: string;
  unit?: "QPS" | "ms" | "bytes" | "%" | "人";
};

type PlotProps = {
  title: string;
  type: "line" | "bar";
  points: TrendPoint[];
  series: Series[];
  onDay?: (day: string) => void;
};

const compact = new Intl.NumberFormat("zh-CN", { notation: "compact", maximumFractionDigits: 2 });

function valueText(value: number | null | undefined, unit: Series["unit"], tick = false) {
  if (value == null) return "—";
  if (unit === "bytes") return formatBytes(value);
  if (unit === "QPS") return formatQps(value);
  if (unit === "%") return format(value, "%");
  return (tick ? compact.format(value) : format(value)) + (unit ? " " + unit : "");
}

function plotChart(canvas: HTMLCanvasElement, { type, points, series }: Pick<PlotProps, "type" | "points" | "series">) {
  const style = getComputedStyle(canvas);
  const unit = series[0].unit;
  const line = type === "line";
  const hourly = points[0].label.includes(":");
  const crossesYear = !hourly && points[0].label.slice(0, 4) !== points.at(-1)?.label.slice(0, 4);
  const labels = points.map(({ label }) => hourly ? label.slice(0, 2) + "时" : label.slice(crossesYear ? 2 : 5));
  const datasets = series.map(({ label, key, color }) => {
    const data = points.map((point) => point.values[key] ?? null);
    if (!line) {
      return {
        label, data, backgroundColor: color + "dc", hoverBackgroundColor: color,
        maxBarThickness: 42, borderRadius: 4,
      };
    }
    const shade = canvas.getContext("2d")!.createLinearGradient(0, 0, 0, canvas.clientHeight);
    shade.addColorStop(0, color + "25");
    shade.addColorStop(1, color + "02");
    return {
      label, data, borderColor: color, backgroundColor: shade,
      borderWidth: 2, fill: true, cubicInterpolationMode: "monotone" as const,
      pointBackgroundColor: color, pointBorderColor: style.backgroundColor, pointBorderWidth: 1,
      pointRadius: data.map((_, i) => data.length <= 31 || (data[i - 1] == null && data[i + 1] == null) ? 3 : 0),
      pointHoverRadius: 4.5, pointHoverBackgroundColor: color, pointHoverBorderColor: "#fff",
    };
  });
  const ticks = { color: style.color, font: { size: 11, family: style.fontFamily } };
  return new Chart(canvas, {
    type,
    data: { labels, datasets },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, events: [],
      scales: {
        x: {
          border: { display: false }, grid: { display: false },
          ticks: { ...ticks, autoSkip: false, maxRotation: 0, padding: 6 },
          afterBuildTicks(scale) {
            const capacity = Math.floor((scale.chart.width - 48) / (crossesYear ? 68 : 50));
            const count = Math.min(labels.length, 8, Math.max(3, capacity));
            scale.ticks = Array.from({ length: count }, (_, i) =>
              scale.ticks[Math.round(i * (labels.length - 1) / Math.max(count - 1, 1))]);
          },
        },
        y: {
          beginAtZero: true, max: series[0].key === "accuracy" ? 100 : undefined,
          border: { display: false, dash: [3, 4] },
          grid: { color: style.getPropertyValue("--border"), drawTicks: false },
          ticks: {
            ...ticks, maxTicksLimit: 5, padding: 7, precision: !unit || unit === "人" ? 0 : undefined,
            callback: (value) => valueText(Number(value), unit, true),
          },
        },
      },
    },
  });
}

type Cursor = { index: number; left: number; touch: boolean };

export function TrendPlot(props: PlotProps) {
  const { title, points, series, onDay, type } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const chart = useRef<ReturnType<typeof plotChart> | null>(null);
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const hasData = points.some(({ values }) => series.some(({ key }) => values[key] != null));
  const point = cursor && points[cursor.index];
  const day = onDay && point?.day;

  useEffect(() => {
    if (!canvas.current) return;
    const plot = plotChart(canvas.current, { type, points, series });
    chart.current = plot;
    return () => {
      plot.destroy();
      chart.current = null;
    };
  }, [type, points, series]);

  useEffect(() => {
    const plot = chart.current;
    if (!plot || (!cursor && !plot.getActiveElements().length)) return;
    const active = series.flatMap(({ key }, datasetIndex) =>
      cursor && point && point.values[key] != null ? [{ datasetIndex, index: cursor.index }] : []);
    plot.setActiveElements(active);
    plot.draw();
  }, [cursor, point, series]);

  function inspect(index: number, touch = false) {
    const plot = chart.current;
    if (!plot || index < 0 || index >= points.length) return;
    const left = plot.scales.x.getPixelForValue(index) / plot.width * 100;
    if (cursor?.index !== index || cursor.touch !== touch) setCursor({ index, left, touch });
  }

  function pointer(event: PointerEvent<HTMLCanvasElement>) {
    const plot = chart.current;
    if (!plot) return;
    const { offsetX } = event.nativeEvent;
    if (offsetX < plot.chartArea.left - 4 || offsetX > plot.chartArea.right + 4) {
      setCursor(null);
      return;
    }
    const index = plot.scales.x.getValueForPixel(offsetX);
    if (index == null || index < 0 || index >= points.length) setCursor(null);
    else inspect(index, event.pointerType === "touch");
  }

  function navigate(event: KeyboardEvent<HTMLCanvasElement>) {
    const index = cursor?.index ?? 0;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowLeft": inspect(index - 1); break;
      case "ArrowUp":
      case "ArrowRight": inspect(index + 1); break;
      case "Home": inspect(0); break;
      case "End": inspect(points.length - 1); break;
      case "Enter": if (day) onDay(day); break;
      case "Escape": setCursor(null); break;
      default: return;
    }
    event.preventDefault();
  }

  if (!hasData) return <div className="grid h-44 place-items-center text-xs text-muted-foreground">暂无数据</div>;
  const current = point ?? points[0];
  const readings = series.map((s) => ({ ...s, text: valueText(current.values[s.key], s.unit) }));
  const notes: string[] = [];
  const { clientErrors, serverErrors, practice, study } = current.values;
  const metric = series[0].key;
  if ((metric === "httpErrors" || metric === "errorRate") && current.values.httpErrors != null) {
    notes.push("4xx " + format(clientErrors) + " · 5xx " + format(serverErrors));
  }
  if (metric === "reviews" && practice != null) {
    notes.push("练习 " + format(practice) + " · 学习 " + format(study));
  }
  if (current.peakAt && series.some((s) => s.key === "peak")) notes.push("峰值时间 " + current.peakAt);
  if (current.minutes && current.minutes < (current.day ? 1440 : 60)) {
    notes.push("已归档 " + format(current.minutes) + " 分钟");
  } else if (!current.minutes && series.every((s) => current.values[s.key] == null)) {
    notes.push("暂无归档");
  }
  const description = [current.label, ...readings.map((s) => s.label + " " + s.text), ...notes];
  return (
    <div className="relative h-44 text-xs tabular-nums">
      <canvas ref={canvas} role="slider" aria-label={title} tabIndex={0} aria-valuemin={0}
        aria-valuemax={points.length - 1} aria-valuenow={cursor?.index ?? 0}
        aria-valuetext={description.join("，")}
        aria-description={day ? "方向键切换日期，回车查看分时" : "方向键切换时间"}
        className="size-full touch-pan-y bg-card text-muted-foreground outline-ring focus-visible:outline-2"
        style={{ cursor: day ? "pointer" : "crosshair" }}
        onPointerDown={pointer} onPointerMove={pointer} onPointerCancel={() => setCursor(null)}
        onPointerLeave={(event) => { if (event.pointerType !== "touch") setCursor(null); }}
        onClick={() => { if (day && !cursor?.touch) onDay(day); }}
        onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) inspect(0); }}
        onBlur={() => setCursor(null)} onKeyDown={navigate} />
      {cursor && point && <>
        <div className="pointer-events-none absolute top-1 bottom-7 border-l border-dashed border-foreground/35"
          style={{ left: cursor.left + "%" }} />
        <div className="pointer-events-none absolute top-1 z-10 min-w-36 rounded-lg border bg-popover/95 px-3 py-2 text-popover-foreground shadow-md"
          style={cursor.left < 54 ? { right: 4 } : { left: 4 }}>
          <p className="mb-1 font-medium">{point.label}</p>
          {readings.map((item) => <div key={item.key} className="flex items-center gap-1.5 leading-5">
            <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
            <span className="text-muted-foreground">{item.label}</span><span className="ml-auto pl-3 font-medium">{item.text}</span>
          </div>)}
          {notes.map((note) => <p key={note} className="mt-1 text-muted-foreground">{note}</p>)}
          {cursor.touch && day && <button type="button" className="pointer-events-auto mt-1.5 text-primary"
            onPointerDown={(event) => event.preventDefault()} onClick={() => onDay(day)}>查看分时 →</button>}
        </div>
      </>}
    </div>
  );
}
