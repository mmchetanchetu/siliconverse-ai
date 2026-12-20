export interface RoadmapNode {
  id: string;
  topic: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  status: 'pending' | 'in_progress' | 'completed' | 'skipped';
  score?: number;
  timeSpent: number;
}

export interface Roadmap {
  id: string;
  title: string;
  domain: string;
  experienceLevel: string;
  careerGoal: string;
  status: 'active' | 'completed' | 'paused';
  aiGenerated: boolean;
  progress: number;
  nodes: RoadmapNode[];
}

export const INITIAL_ROADMAPS: Roadmap[] = [
  {
    id: '1',
    title: 'Beginner DV Engineer Roadmap',
    domain: 'Design Verification',
    experienceLevel: 'Beginner',
    careerGoal: 'DV Engineer at NVIDIA',
    status: 'active',
    aiGenerated: true,
    progress: 45,
    nodes: [
      { id: 'n1', topic: 'Verilog Basics', difficulty: 'beginner', status: 'completed', score: 85, timeSpent: 120 },
      { id: 'n2', topic: 'SystemVerilog Basics', difficulty: 'beginner', status: 'completed', score: 78, timeSpent: 180 },
      { id: 'n3', topic: 'Assertions (SVA)', difficulty: 'intermediate', status: 'completed', score: 72, timeSpent: 150 },
      { id: 'n4', topic: 'UVM Phases', difficulty: 'intermediate', status: 'in_progress', score: 0, timeSpent: 45 },
      { id: 'n5', topic: 'UVM Sequencer', difficulty: 'intermediate', status: 'pending', score: 0, timeSpent: 0 },
      { id: 'n6', topic: 'UVM Driver', difficulty: 'intermediate', status: 'pending', score: 0, timeSpent: 0 },
      { id: 'n7', topic: 'UVM Monitor', difficulty: 'intermediate', status: 'pending', score: 0, timeSpent: 0 },
      { id: 'n8', topic: 'UVM Scoreboard', difficulty: 'intermediate', status: 'pending', score: 0, timeSpent: 0 },
    ],
  },
  {
    id: '2',
    title: 'Senior DV Engineer Roadmap',
    domain: 'Design Verification',
    experienceLevel: 'senior',
    careerGoal: 'Senior DV Engineer at NVIDIA',
    status: 'active',
    aiGenerated: true,
    progress: 30,
    nodes: [
      { id: 'n21', topic: 'Formal Verification Basics', difficulty: 'advanced', status: 'in_progress', score: 0, timeSpent: 90 },
      { id: 'n22', topic: 'CPU Verification', difficulty: 'advanced', status: 'pending', score: 0, timeSpent: 0 },
      { id: 'n23', topic: 'Cache Coherency', difficulty: 'advanced', status: 'pending', score: 0, timeSpent: 0 },
      { id: 'n24', topic: 'Performance Verification', difficulty: 'advanced', status: 'pending', score: 0, timeSpent: 0 },
    ],
  },
  {
    id: '3',
    title: 'Analog Layout Beginner',
    domain: 'Analog Layout',
    experienceLevel: 'beginner',
    careerGoal: 'Analog Layout Engineer',
    status: 'active',
    aiGenerated: true,
    progress: 10,
    nodes: [
      { id: 'n31', topic: 'Matching Techniques', difficulty: 'beginner', status: 'in_progress', score: 0, timeSpent: 45 },
      { id: 'n32', topic: 'Common Centroid', difficulty: 'intermediate', status: 'pending', score: 0, timeSpent: 0 },
      { id: 'n33', topic: 'Guard Rings', difficulty: 'intermediate', status: 'pending', score: 0, timeSpent: 0 },
    ],
  },
];

export const ROADMAP_TEMPLATES: Array<Omit<Roadmap, 'id' | 'progress' | 'status' | 'aiGenerated' | 'nodes'> & { topics: Array<{ topic: string; difficulty: RoadmapNode['difficulty'] }> }> = [
  {
    title: 'STA Engineer Roadmap',
    domain: 'STA',
    experienceLevel: 'Intermediate',
    careerGoal: 'STA Engineer at Qualcomm',
    topics: [
      { topic: 'Timing Paths & Slack', difficulty: 'beginner' },
      { topic: 'Setup/Hold Checks', difficulty: 'intermediate' },
      { topic: 'Clock Uncertainty & Skew', difficulty: 'intermediate' },
      { topic: 'OCV / AOCV / POCV', difficulty: 'advanced' },
      { topic: 'ECO & Timing Closure', difficulty: 'advanced' },
    ],
  },
  {
    title: 'DFT Engineer Roadmap',
    domain: 'DFT',
    experienceLevel: 'Intermediate',
    careerGoal: 'DFT Engineer at Intel',
    topics: [
      { topic: 'Scan Chain Insertion', difficulty: 'beginner' },
      { topic: 'ATPG Fundamentals', difficulty: 'intermediate' },
      { topic: 'MBIST & LBIST', difficulty: 'intermediate' },
      { topic: 'Boundary Scan (JTAG)', difficulty: 'intermediate' },
      { topic: 'Test Compression', difficulty: 'advanced' },
    ],
  },
  {
    title: 'RTL Design Engineer Roadmap',
    domain: 'RTL Design',
    experienceLevel: 'Beginner',
    careerGoal: 'RTL Design Engineer at AMD',
    topics: [
      { topic: 'Verilog & SystemVerilog', difficulty: 'beginner' },
      { topic: 'FSM Design', difficulty: 'beginner' },
      { topic: 'Clock Domain Crossing', difficulty: 'intermediate' },
      { topic: 'Pipelining & Retiming', difficulty: 'intermediate' },
      { topic: 'Low Power RTL', difficulty: 'advanced' },
    ],
  },
];

export function computeProgress(roadmap: Roadmap): number {
  if (!roadmap.nodes.length) return 0;
  const completed = roadmap.nodes.filter((n) => n.status === 'completed').length;
  return Math.round((completed / roadmap.nodes.length) * 100);
}
