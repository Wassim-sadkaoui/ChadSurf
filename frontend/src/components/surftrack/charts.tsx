import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
type ForecastPoint = {
  time: string;
  wave: number | null;
  swell: number | null;
  tide: number | null;
};
const axis = { fontSize: 11, fill: "var(--muted-foreground)" };
export function ForecastChart({ data, tide = false }: { data: ForecastPoint[]; tide?: boolean }) {
  return (
    <div
      className="chart-frame"
      role="img"
      aria-label={tide ? "Sea level chart in metres" : "Wave and swell height chart in metres"}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
          <defs>
            <linearGradient id={tide ? "tide-fill" : "wave-fill"} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.2} />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
          <XAxis dataKey="time" tick={axis} axisLine={false} tickLine={false} />
          <YAxis tick={axis} axisLine={false} tickLine={false} unit="m" />
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              fontSize: 12,
            }}
          />
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey={tide ? "tide" : "wave"}
            name={tide ? "Sea level (m)" : "Wave (m)"}
            stroke="var(--primary)"
            fill={`url(#${tide ? "tide-fill" : "wave-fill"})`}
            strokeWidth={2.5}
          />
          {!tide && (
            <Area
              isAnimationActive={false}
              type="monotone"
              dataKey="swell"
              name="Swell (m)"
              stroke="var(--seafoam)"
              strokeWidth={2}
              fill="none"
              strokeDasharray="5 4"
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
export function ActivityChart({
  data,
  research = false,
}: {
  data: { month: string; hours?: number; sessions: number; reports: number }[];
  research?: boolean;
}) {
  return (
    <div
      className="chart-frame"
      role="img"
      aria-label="Monthly activity and environmental reporting chart"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, left: -20, right: 5, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
          <XAxis dataKey="month" tick={axis} tickLine={false} axisLine={false} />
          <YAxis tick={axis} tickLine={false} axisLine={false} />
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar
            isAnimationActive={false}
            dataKey={research ? "sessions" : "hours"}
            name={research ? "Sessions" : "Surfing hours"}
            fill="var(--primary)"
            radius={[3, 3, 0, 0]}
            maxBarSize={26}
          />
          <Bar
            isAnimationActive={false}
            dataKey="reports"
            name="Observations"
            fill="var(--seafoam)"
            radius={[3, 3, 0, 0]}
            maxBarSize={26}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
export function PollutionChart({ data }: { data: { name: string; value: number }[] }) {
  return (
    <div className="chart-frame" role="img" aria-label="Pollution category distribution">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            isAnimationActive={false}
            data={data}
            innerRadius={62}
            outerRadius={90}
            paddingAngle={4}
            dataKey="value"
            nameKey="name"
          >
            {data.map((d, i) => (
              <Cell
                key={d.name}
                fill={["var(--primary)", "var(--seafoam)", "var(--ocean)", "var(--warning)"][i % 4]}
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
