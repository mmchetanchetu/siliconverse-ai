'use client';

import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';

export function SkillRadar({ data }: { data: { domain: string; score: number }[] }) {
  if (data.length === 0) return <div className="h-64 flex items-center justify-center text-gray-500">No skill data yet</div>;
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data}>
          <PolarGrid />
          <PolarAngleAxis dataKey="domain" />
          <PolarRadiusAxis domain={[0, 100]} />
          <Radar dataKey="score" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.6} strokeWidth={2} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

