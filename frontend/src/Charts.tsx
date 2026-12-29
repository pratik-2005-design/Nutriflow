import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Bar,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import { fmt, type Row } from "./core";

export default function Charts({
  days,
  weight,
  goal,
}: {
  days: Row[];
  weight?: boolean;
  goal?: number;
}) {
  const data = days.map((d) => ({
    ...d,
    day: fmt(
      d.date || d.recordedDate,
      days.length === 7 && !weight ? { weekday: "short" } : undefined,
    ),
    intake: d.hasLogs ? d.calories : null,
  }));
  return (
    <>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 16, right: 10, left: -12, bottom: 0 }}
          >
            <defs>
              <linearGradient id="nfBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#16a34a" stopOpacity={0.95} />
                <stop offset="100%" stopColor="#10b981" stopOpacity={0.62} />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="var(--line)"
              strokeDasharray="4 4"
            />
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              fontSize={12}
              stroke="var(--muted)"
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              fontSize={12}
              stroke="var(--muted)"
              domain={weight ? ["auto", "auto"] : [0, "auto"]}
            />
            <Tooltip
              contentStyle={{
                background: "var(--paper)",
                borderRadius: 12,
                borderColor: "var(--line)",
                boxShadow: "0 10px 28px rgba(15, 23, 42, 0.12)",
                fontSize: 13,
              }}
              cursor={{ fill: "var(--tint)", opacity: 0.7 }}
            />
            {weight ? (
              <Line
                type="monotone"
                dataKey="weightKg"
                name="Weight (kg)"
                stroke="#16a34a"
                strokeWidth={3}
                dot={{ r: 4, fill: "#16a34a", strokeWidth: 2, stroke: "var(--paper)" }}
                activeDot={{ r: 6 }}
              />
            ) : (
              <Bar
                dataKey="intake"
                name="Logged (kcal)"
                fill="url(#nfBarGrad)"
                maxBarSize={38}
                radius={[8, 8, 2, 2]}
              />
            )}
            {weight ? (
              goal && (
                <ReferenceLine
                  y={goal}
                  stroke="#e69b33"
                  strokeDasharray="5 4"
                  ifOverflow="extendDomain"
                />
              )
            ) : (
              <Line
                dataKey="target"
                name="Target"
                stroke="#e49b31"
                strokeWidth={2.5}
                strokeDasharray="6 4"
                dot={{ r: 3.5, fill: "#e49b31", strokeWidth: 1.5, stroke: "var(--paper)" }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <details>
        <summary>View chart data</summary>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>{weight ? "kg" : "kcal"}</th>
              <th>Target</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date || d.recordedDate}>
                <td>{d.date || d.recordedDate}</td>
                <td>
                  {weight ? d.weightKg : d.hasLogs ? d.calories : "No logs"}
                </td>
                <td>{(weight ? goal : d.target) ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
