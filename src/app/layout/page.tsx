'use client';

import { useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { CircuitBoard as ChipIcon, Bug, Plus, CheckCircle, AlertTriangle, X } from 'lucide-react';

const DRC_ERRORS = [
  { id: 'd1', rule: 'M1.SPACE.1', message: 'Metal 1 spacing violation at (120.4, 340.8): 0.032µm < 0.050µm', severity: 'Error' },
  { id: 'd2', rule: 'V1.ENCLOSURE.2', message: 'Via 1 enclosure by Metal 2 at (88.0, 210.5): 0.010µm < 0.020µm', severity: 'Error' },
  { id: 'd3', rule: 'M2.WIDTH.1', message: 'Metal 2 minimum width violation at (300.2, 150.1): 0.040µm < 0.060µm', severity: 'Error' },
  { id: 'd4', rule: 'NWELL.SPACE.1', message: 'N-well spacing warning at (45.0, 95.0): 0.180µm < 0.200µm', severity: 'Warning' },
];

const INITIAL_PROJECTS = [
  { id: 'p1', name: 'Floorplan Rev A', stage: 'In Progress', cells: 1240 },
  { id: 'p2', name: 'Block-Level Placement', stage: 'Review', cells: 860 },
];

export default function LayoutPlaygroundPage() {
  const [projects, setProjects] = useState(INITIAL_PROJECTS);
  const [showDrc, setShowDrc] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleNewProject = () => {
    const nextNumber = projects.length + 1;
    const project = {
      id: `p${Date.now()}`,
      name: `Layout Project ${nextNumber}`,
      stage: 'Draft',
      cells: 0,
    };
    setProjects((prev) => [...prev, project]);
    setNotice(`Created "${project.name}". Add a netlist or upload a DEF to start floorplanning.`);
  };

  const handleToggleDrc = () => {
    setShowDrc((prev) => !prev);
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-white mb-1">Physical Design</h1>
              <p className="text-gray-400">Floorplanning, placement, CTS, routing, and signoff for silicon implementation.</p>
            </div>
          </div>

          {notice && (
            <div role="status" className="mb-6 flex items-center justify-between gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 text-sm">
              <span className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 shrink-0" /> {notice}
              </span>
              <button type="button" aria-label="Dismiss notification" onClick={() => setNotice(null)} className="text-green-400/70 hover:text-green-300">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Topic Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { name: 'Floorplanning', difficulty: 'beginner', completed: true },
              { name: 'Placement', difficulty: 'beginner', completed: true },
              { name: 'Clock Tree Synthesis (CTS)', difficulty: 'intermediate', completed: false },
              { name: 'Routing', difficulty: 'intermediate', completed: false },
              { name: 'STA Signoff', difficulty: 'advanced', completed: false },
            ].map((topic) => (
              <div key={topic.name} className="p-4 rounded-lg border border-white/10 hover:border-blue-500/50 transition-all cursor-pointer group">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-medium text-white">{topic.name}</h3>
                    <span
                      className={`text-xs px-2 py-1 rounded ${
                        topic.difficulty === 'beginner'
                          ? 'bg-green-500/10 text-green-400 border border-green-500/20'
                          : topic.difficulty === 'intermediate'
                          ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                          : 'text-purple-400 bg-purple-500/10 border border-purple-500/20'
                      }`}
                    >
                      {topic.difficulty.charAt(0).toUpperCase() + topic.difficulty.slice(1)}
                    </span>
                  </div>
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      topic.completed ? 'bg-green-500/20 text-green-400' : 'bg-white/5 text-gray-500 border border-white/10'
                    }`}
                  >
                    {topic.completed ? '✓' : '⟳'}
                  </div>
                </div>
                <div className="mt-3">
                  <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500/30 rounded-full" style={{ width: topic.completed ? '100%' : '40%' }} />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-gray-500 mt-1">
                    <span>{topic.completed ? '100%' : '60%'}</span>
                    <span>100%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Actions */}
          <div className="mt-8 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={handleNewProject}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-white/10 hover:bg-white/5 hover:text-white transition-colors"
            >
              <ChipIcon className="w-4 h-4" />
              New Layout Project
            </button>
            <button
              type="button"
              onClick={handleToggleDrc}
              aria-expanded={showDrc}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-white/10 text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              <Bug className="w-4 h-4" />
              {showDrc ? 'Hide DRC Errors' : 'View DRC Errors'}
            </button>
          </div>

          {/* Projects */}
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <GlassCard className="p-6">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                <Plus className="w-5 h-5 text-blue-400" /> Layout Projects
              </h2>
              <div className="space-y-3">
                {projects.map((project) => (
                  <div key={project.id} className="flex items-center justify-between p-3 rounded-lg border border-white/10">
                    <div>
                      <div className="font-medium text-white">{project.name}</div>
                      <div className="text-xs text-gray-500">
                        {project.cells} cells • {project.stage}
                      </div>
                    </div>
                    <span className="text-xs px-2 py-1 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                      {project.stage}
                    </span>
                  </div>
                ))}
              </div>
            </GlassCard>

            {showDrc && (
              <GlassCard className="p-6">
                <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-red-400" /> DRC Errors ({DRC_ERRORS.length})
                </h2>
                <div className="space-y-3">
                  {DRC_ERRORS.map((err) => (
                    <div key={err.id} className="p-3 rounded-lg border border-white/10">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-mono text-xs text-red-400">{err.rule}</span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            err.severity === 'Error' ? 'bg-red-500/10 text-red-400' : 'bg-yellow-500/10 text-yellow-400'
                          }`}
                        >
                          {err.severity}
                        </span>
                      </div>
                      <div className="text-sm text-gray-300">{err.message}</div>
                    </div>
                  ))}
                </div>
              </GlassCard>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
