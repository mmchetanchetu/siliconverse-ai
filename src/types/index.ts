/**
 * SiliconVerse AI — Type Definitions
 * Centralized type definitions for the platform
 */

// ============================================
// RAG Pipeline Types
// ============================================

export interface RAGPipelineState {
  sourceUrl: string;
  sourceType: 'webpage' | 'github' | 'youtube' | 'document' | 'video';
  domain: string;
  rawContent: string | null;
  extractedConcepts: ExtractedConcept[] | null;
  extractionErrors: string[];
  originalContent: OriginalContent | null;
  generationErrors: string[];
  storedInQdrant: boolean;
  storedInPostgres: boolean;
  qdrantPointId: string | null;
  postgresContentId: string | null;
  reviewStatus: 'pending' | 'approved' | 'rejected' | 'needs_revision';
  reviewNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
  step: 'ingest' | 'extract' | 'generate' | 'store' | 'review' | 'complete' | 'failed';
  error: string | null;
}

export interface ExtractedConcept {
  name: string;
  definition: string;
  relationship: string;
  weight: number;
  domain: string;
  confidence: number;
}

export interface OriginalContent {
  title: string;
  slug: string;
  body: string;
  contentType: 'article' | 'tutorial' | 'diagram' | 'code_example' | 'video';
  explanationLevel: 'beginner' | 'intermediate' | 'industry';
  keyConcepts: string[];
  realWorldUseCases: string[];
  exampleCode?: string;
  diagramSvg?: string;
  sourceReferences: string[];
  aiGenerated: boolean;
}

// ============================================
// Content Scheduler Types
// ============================================

export interface ContentGenerationJob {
  domainId: string;
  domainName: string;
  domainSlug: string;
  topics: string[];
  sourceUrls: string[];
  priority: 'high' | 'medium' | 'low';
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  createdAt: Date;
  completedAt?: Date;
  error?: string;
}

// ============================================
// Domain Types
// ============================================

export interface DomainInfo {
  id: string;
  name: string;
  slug: string;
  color: string;
  icon: string;
  description: string;
}

export const DOMAINS: DomainInfo[] = [
  { id: 'design-verification', name: 'Design Verification', slug: 'design-verification', color: 'blue', icon: '🔍', description: 'SystemVerilog, UVM, Assertions, Coverage, Formal Verification' },
  { id: 'rtl-design', name: 'RTL Design', slug: 'rtl-design', color: 'silicon', icon: '⚡', description: 'FSM, CDC, Pipeline, Low Power Design' },
  { id: 'physical-design', name: 'Physical Design', slug: 'physical-design', color: 'green', icon: '📐', description: 'Floorplanning, Placement, CTS, Routing, STA, Signoff' },
  { id: 'analog-layout', name: 'Analog Layout', slug: 'analog-layout', color: 'blue', icon: '🔌', description: 'Matching, Common Centroid, Guard Rings, LVS, DRC, Parasitic' },
  { id: 'analog-design', name: 'Analog Design', slug: 'analog-design', color: 'blue', icon: '📊', description: 'Op-Amps, Bandgap, PLL, ADC/DAC' },
  { id: 'digital-design', name: 'Digital Design', slug: 'digital-design', color: 'silicon', icon: '🔢', description: 'Combinational, Sequential, Arithmetic, Memory' },
  { id: 'sta', name: 'STA', slug: 'sta', color: 'silicon', icon: '⏱️', description: 'Timing Setup/Hold, Clock Uncertainty, OCV, ECO' },
  { id: 'dft', name: 'DFT', slug: 'dft', color: 'green', icon: '🧪', description: 'Scan, ATPG, BIST, Boundary Scan' },
  { id: 'fpga', name: 'FPGA', slug: 'fpga', color: 'blue', icon: '🔧', description: 'Architecture, Synthesis, Implementation, Timing Closure' },
  { id: 'embedded', name: 'Embedded Systems', slug: 'embedded', color: 'green', icon: '💻', description: 'ARM, RTOS, Bare Metal, Driver Development' },
  { id: 'architecture', name: 'Computer Architecture', slug: 'architecture', color: 'silicon', icon: '🏗️', description: 'Pipelining, Cache Coherency, Branch Prediction, Memory Hierarchy' },
  { id: 'soc', name: 'SoC Design', slug: 'soc', color: 'blue', icon: '🔗', description: 'Interconnect, Power Management, Verification Flow' },
  { id: 'lowpower', name: 'Low Power Verification', slug: 'lowpower', color: 'green', icon: '🔋', description: 'UPF, CPF, Power Aware Verification, Power Intent' },
  { id: 'emulation', name: 'Emulation & Prototyping', slug: 'emulation', color: 'silicon', icon: '🖥️', description: 'Emulators, FPGA Prototyping, Hybrid Verification' },
  { id: 'linux', name: 'Linux & Scripting for VLSI', slug: 'linux', color: 'green', icon: '🐧', description: 'Bash, Tcl, Perl, Make, Build Systems' },
  { id: 'python', name: 'Python Automation for VLSI', slug: 'python', color: 'blue', icon: '🐍', description: 'Regression, Data Analysis, Flow Automation' },
  { id: 'ai-semiconductor', name: 'AI for Semiconductor Engineering', slug: 'ai-semiconductor', color: 'green', icon: '🤖', description: 'ML for EDA, AI-Driven Verification, LLM for Chip Design' },
];

export interface ContentSourceConfig {
  topics: string[];
  sources: string[];
  priority: 'high' | 'medium' | 'low';
}

export const DOMAIN_CONTENT_SOURCES: Record<string, ContentSourceConfig> = {
  'design-verification': {
    topics: ['UVM', 'Assertions (SVA)', 'Coverage', 'OOP', 'SystemVerilog', 'Formal Verification', 'Scoreboards', 'Sequences', 'Virtual Sequences', 'Register Models', 'Emulation'],
    sources: [
      'https://github.com/SACHINUR17/VLSI-Design-Verification-Projects',
      'https://nptel.ac.in/courses/108107129',
    ],
    priority: 'high',
  },
  'rtl-design': {
    topics: ['FSM Design', 'Clock Domain Crossing', 'Pipeline Design', 'Low Power Design', 'Arbiters'],
    sources: [
      'https://github.com/ekb0412/100DaysofRTL',
      'https://github.com/RarityBrown/ic-self-learning',
    ],
    priority: 'high',
  },
  'physical-design': {
    topics: ['Floorplanning', 'Placement', 'CTS', 'Routing', 'STA', 'Signoff'],
    sources: [
      'https://github.com/twweeb/VLSI-Physical-Design-Automation',
      'https://github.com/VardhanSuroshi/VLSI-ASIC-Design-Flow',
      'https://nptel.ac.in/courses/108107129',
    ],
    priority: 'high',
  },
  'analog-layout': {
    topics: ['Matching Techniques', 'Common Centroid', 'Guard Rings', 'LVS', 'DRC', 'Parasitic Analysis'],
    sources: [
      'https://nptel.ac.in/courses/117101106',
      'https://github.com/RarityBrown/ic-self-learning',
    ],
    priority: 'high',
  },
  'analog-design': {
    topics: ['Op-Amps', 'Bandgap', 'PLL', 'ADC/DAC', 'Current Mirrors'],
    sources: [
      'https://nptel.ac.in/courses/117101106',
      'https://nptel.ac.in/courses/108106105',
    ],
    priority: 'high',
  },
  'digital-design': {
    topics: ['Combinational Logic', 'Sequential Logic', 'Arithmetic', 'Memory'],
    sources: [
      'https://nptel.ac.in/courses/117103063',
      'https://nptel.ac.in/courses/117106086',
    ],
    priority: 'medium',
  },
  'sta': {
    topics: ['Setup/Hold', 'Clock Uncertainty', 'OCV', 'ECO', 'Timing Closure'],
    sources: [
      'https://nptel.ac.in/courses/108107129',
    ],
    priority: 'high',
  },
  'dft': {
    topics: ['Scan', 'ATPG', 'BIST', 'Boundary Scan'],
    sources: [
      'https://github.com/RarityBrown/ic-self-learning',
    ],
    priority: 'high',
  },
  'fpga': {
    topics: ['Architecture', 'Synthesis', 'Implementation', 'Timing Closure'],
    sources: [
      'https://github.com/ekb0412/100DaysofRTL',
    ],
    priority: 'medium',
  },
  'embedded': {
    topics: ['ARM', 'RTOS', 'Bare Metal', 'Driver Development'],
    sources: [
      'https://github.com/meiniKi/FazyRV',
    ],
    priority: 'medium',
  },
  'architecture': {
    topics: ['Pipelining', 'Cache Coherency', 'Branch Prediction', 'Memory Hierarchy'],
    sources: [
      'https://github.com/meiniKi/FazyRV',
      'https://github.com/bodsvei/2D-systolic-array',
    ],
    priority: 'medium',
  },
  'soc': {
    topics: ['Interconnect', 'Power Management', 'Verification Flow'],
    sources: [
      'https://github.com/VardhanSuroshi/VLSI-ASIC-Design-Flow',
    ],
    priority: 'high',
  },
  'lowpower': {
    topics: ['UPF', 'CPF', 'Power Aware Verification', 'Power Intent'],
    sources: [
      'https://github.com/zhangmozhe/microshift_compression',
    ],
    priority: 'high',
  },
  'emulation': {
    topics: ['Emulators', 'FPGA Prototyping', 'Hybrid Verification', 'Bring-up'],
    sources: [
      'https://github.com/RarityBrown/ic-self-learning',
    ],
    priority: 'medium',
  },
  'linux': {
    topics: ['Bash', 'Tcl', 'Perl', 'Make', 'Build Systems'],
    sources: [
      'https://github.com/RarityBrown/ic-self-learning',
    ],
    priority: 'medium',
  },
  'python': {
    topics: ['Regression', 'Data Analysis', 'Flow Automation'],
    sources: [
      'https://github.com/lip6/alliance-check-toolkit',
    ],
    priority: 'medium',
  },
  'ai-semiconductor': {
    topics: ['ML for EDA', 'AI-Driven Verification', 'LLM for Chip Design', 'Neural Network Accelerators'],
    sources: [
      'https://github.com/srohit0/mida',
      'https://github.com/weiber2002/ICRTL-Benchmark',
      'https://github.com/zwhexplorer/Spiking-Neural-Network-Accelerator-EE552-project',
    ],
    priority: 'high',
  },
};

// ============================================
// Experience Levels
// ============================================

export const EXPERIENCE_LEVELS = ['beginner', 'intermediate', 'senior', 'lead', 'architect'] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export const SUBSCRIPTION_TIERS = ['free', 'premium', 'enterprise'] as const;
export type SubscriptionTier = (typeof SUBSCRIPTION_TIERS)[number];

export const INTERVIEW_TYPES = ['mcq', 'descriptive', 'voice', 'debugging', 'scenario', 'architecture', 'coding', 'mixed'] as const;
export type InterviewType = (typeof INTERVIEW_TYPES)[number];

export const COMPANY_STYLES = [
  'nvidia', 'intel', 'amd', 'qualcomm', 'synopsys', 'cadence', 'mediatek', 'broadcom', 'apple',
] as const;
export type CompanyStyle = (typeof COMPANY_STYLES)[number];

// ============================================
// API Response Types
// ============================================

export interface AIExplanation {
  beginner_explanation: string;
  intermediate_explanation: string;
  industry_explanation: string;
  real_world_use_cases: string[];
  example_code?: string;
  diagram_svg?: string;
  key_concepts: string[];
  suggested_followups: string[];
  learning_plan: string[];
}

export interface InterviewScore {
  overall_score: number;
  technical_accuracy: number;
  completeness: number;
  confidence: number;
  communication: number;
  strengths: string[];
  weak_areas: string[];
  suggestions: string[];
}

export interface SkillRadarData {
  domain: string;
  score: number;
}
