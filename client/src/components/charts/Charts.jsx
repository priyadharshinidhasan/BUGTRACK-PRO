import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { CHART_COLORS, PRIORITY_COLORS, STATUS_COLORS } from '../../constants';

const axis = { fontSize: 11, fill: '#898B84' };
const grid = <CartesianGrid stroke="#E4DFD3" strokeDasharray="3 3" vertical={false} />;
const tip = <Tooltip contentStyle={{ border: '1px solid #E4DFD3', borderRadius: 6, fontSize: 12, boxShadow: '0 8px 24px rgba(32,35,33,.14)' }} cursor={{ fill: 'rgba(197,164,109,0.10)' }} />;
const legend = <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />;
const NoData = () => <div className="flex h-full items-center justify-center text-sm text-stone">No data for this selection yet.</div>;
const short = (d) => (d ? d.slice(5) : d);

export function CreatedResolvedChart({ data }) {
  if (!data || !data.length) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ left: -18, right: 8, top: 4 }}>
        {grid}<XAxis dataKey="date" tickFormatter={short} tick={axis} tickLine={false} axisLine={false} minTickGap={24} /><YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} />{tip}{legend}
        <Area type="linear" dataKey="created" name="Created" stroke="#303632" fill="#303632" fillOpacity={0.12} strokeWidth={2} />
        <Area type="linear" dataKey="resolved" name="Resolved" stroke="#C5A46D" fill="#C5A46D" fillOpacity={0.25} strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
export function MonthlyChart({ data, series = [['created', 'Created', '#303632'], ['resolved', 'Resolved', '#C5A46D']] }) {
  if (!data || !data.length) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ left: -18, right: 8, top: 4 }}>
        {grid}<XAxis dataKey={data[0].label ? 'label' : 'month'} tick={axis} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} />{tip}{legend}
        {series.map(([k, n, c]) => <Bar key={k} dataKey={k} name={n} fill={c} radius={[3, 3, 0, 0]} maxBarSize={28} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}
export function DonutChart({ data, palette }) {
  const rows = (data || []).filter((d) => d.value > 0);
  if (!rows.length) return <NoData />;
  const color = (name, i) => (palette && palette[name]) || CHART_COLORS[i % CHART_COLORS.length];
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={rows} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="82%" paddingAngle={2} stroke="#fff">{rows.map((r, i) => <Cell key={r.name} fill={color(r.name, i)} />)}</Pie>
        {tip}{legend}
      </PieChart>
    </ResponsiveContainer>
  );
}
export const PriorityDonut = ({ data }) => <DonutChart data={data} palette={PRIORITY_COLORS} />;
export const StatusDonut = ({ data }) => <DonutChart data={data} palette={STATUS_COLORS} />;
export function HBarChart({ data, dataKey = 'value', nameKey = 'name', color = '#C5A46D', unit = '', max }) {
  if (!data || !data.length) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid stroke="#E4DFD3" strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" allowDecimals={false} tick={axis} tickLine={false} axisLine={false} domain={[0, max || 'auto']} unit={unit} />
        <YAxis type="category" dataKey={nameKey} tick={axis} tickLine={false} axisLine={false} width={96} />{tip}
        <Bar dataKey={dataKey} fill={color} radius={[0, 3, 3, 0]} maxBarSize={18} />
      </BarChart>
    </ResponsiveContainer>
  );
}
export function WorkloadChart({ data }) {
  if (!data || !data.length) return <NoData />;
  const rows = data.map((d) => ({ ...d, other: d.open - d.critical }));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid stroke="#E4DFD3" strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" allowDecimals={false} tick={axis} tickLine={false} axisLine={false} /><YAxis type="category" dataKey="name" tick={axis} tickLine={false} axisLine={false} width={96} />{tip}{legend}
        <Bar dataKey="other" name="Open" stackId="a" fill="#303632" maxBarSize={18} /><Bar dataKey="critical" name="Critical" stackId="a" fill="#A23B3B" radius={[0, 3, 3, 0]} maxBarSize={18} />
      </BarChart>
    </ResponsiveContainer>
  );
}
export function TrendLine({ data, xKey = 'date', lines }) {
  if (!data || !data.length) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ left: -12, right: 8, top: 4 }}>
        {grid}<XAxis dataKey={xKey} tickFormatter={xKey === 'date' ? short : undefined} tick={axis} tickLine={false} axisLine={false} minTickGap={24} /><YAxis allowDecimals tick={axis} tickLine={false} axisLine={false} />{tip}{lines.length > 1 && legend}
        {lines.map(([k, n, c, dash]) => <Line key={k} type="monotone" dataKey={k} name={n} stroke={c} strokeWidth={2} strokeDasharray={dash} dot={data.length < 20} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}
