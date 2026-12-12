/**
 * SiliconVerse AI — Content Scheduler
 * 
 * Automatically generates learning content for all 17 VLSI domains
 * using the RAG pipeline with public source extraction.
 */

import { ragPipeline } from './rag-pipeline';
import { db } from './db';

export interface ContentGenerationJob {
  domainId: string;
  domainName: string;
  domainSlug: string;
  topics: string[];
  sources: string[];
  priority: 'high' | 'medium' | 'low';
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  createdAt: Date;
  completedAt?: Date;
  error?: string;
}

// Content source mapping per domain
export const DOMAIN_CONTENT_SOURCES: Record<string, {
  topics: string[];
  sources: string[];
  priority: 'high' | 'medium' | 'low';
}> = {
  'design-verification': {
    topics: ['UVM', 'Assertions (SVA)', 'Coverage', 'OOP', 'SystemVerilog', 'Formal Verification', 'Scoreboards', 'Sequences', 'Virtual Sequences', 'Register Models', 'Emulation'],
    sources: [
      'https://github.com/SACHINUR17/VLSI-Design-Verification-Projects',
      'https://nptel.ac.in/courses/108107129', // CMOS Digital VLSI Design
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
      'https://nptel.ac.in/courses/108107129', // CMOS Digital VLSI Design
    ],
    priority: 'high',
  },
  'analog-layout': {
    topics: ['Matching Techniques', 'Common Centroid', 'Guard Rings', 'LVS', 'DRC', 'Parasitic Analysis'],
    sources: [
      'https://nptel.ac.in/courses/117101106', // Analog Circuits IIT Bombay
      'https://github.com/RarityBrown/ic-self-learning',
    ],
    priority: 'high',
  },
  'analog-design': {
    topics: ['Op-Amps', 'Bandgap', 'PLL', 'ADC/DAC', 'Current Mirrors'],
    sources: [
      'https://nptel.ac.in/courses/117101106', // Analog Circuits IIT Bombay
      'https://nptel.ac.in/courses/108106105', // Analog IC Design IIT Madras
    ],
    priority: 'high',
  },
  'digital-design': {
    topics: ['Combinational Logic', 'Sequential Logic', 'Arithmetic', 'Memory'],
    sources: [
      'https://nptel.ac.in/courses/117103063', // Digital Circuits IIT Guwahati
      'https://nptel.ac.in/courses/117106086', // Digital Circuits and Systems IIT Madras
    ],
    priority: 'medium',
  },
  'sta': {
    topics: ['Setup/Hold', 'Clock Uncertainty', 'OCV', 'ECO', 'Timing Closure'],
    sources: [
      'https://nptel.ac.in/courses/108107129', // CMOS Digital VLSI Design IIT Roorkee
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

export class ContentScheduler {
  private jobs: Map<string, ContentGenerationJob> = new Map();
  private isRunning = false;

  async initializeJobs(): Promise<void> {
    for (const [domainSlug, config] of Object.entries(DOMAIN_CONTENT_SOURCES)) {
      const domainName = domainSlug
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');

      const job: ContentGenerationJob = {
        domainId: domainSlug,
        domainName,
        domainSlug,
        topics: config.topics,
        sources: config.sources,
        priority: config.priority,
        status: 'pending',
        createdAt: new Date(),
      };
      this.jobs.set(domainSlug, job);
    }
    console.log(`Initialized ${this.jobs.size} content generation jobs`);
  }

  async generateAllContent(): Promise<ContentGenerationJob[]> {
    this.isRunning = true;
    const results: ContentGenerationJob[] = [];

    // Sort by priority: high first
    const sortedJobs = [...this.jobs.values()].sort((a, b) => {
      const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });

    for (const job of sortedJobs) {
      console.log(`\n📦 Processing domain: ${job.domainName} (${job.priority} priority)`);
      job.status = 'in_progress';

      try {
        // Generate content for each topic in the domain
        for (const topic of job.topics) {
          console.log(`  📝 Generating content: ${topic}`);
          
          // Find relevant sources for this topic
          const relevantSources = this.getRelevantSources(job.domainSlug, topic);
          
          for (const sourceUrl of relevantSources) {
            try {
              await ragPipeline.run({
                sourceUrl,
                sourceType: this.detectSourceType(sourceUrl),
                domain: job.domainSlug,
              });
              console.log(`    ✅ Processed: ${sourceUrl}`);
            } catch (error: any) {
              console.error(`    ❌ Failed: ${sourceUrl} - ${error.message}`);
            }
          }
        }

        job.status = 'completed';
        job.completedAt = new Date();
        console.log(`✅ Domain completed: ${job.domainName}`);
      } catch (error: any) {
        job.status = 'failed';
        job.error = error.message;
        job.completedAt = new Date();
        console.error(`❌ Domain failed: ${job.domainName} - ${error.message}`);
      }

      results.push(job);
    }

    this.isRunning = false;
    return results;
  }

  async generateDomainContent(domainSlug: string): Promise<ContentGenerationJob | null> {
    const job = this.jobs.get(domainSlug);
    if (!job) {
      console.error(`Domain not found: ${domainSlug}`);
      return null;
    }

    job.status = 'in_progress';
    try {
      for (const topic of job.topics) {
        console.log(`📝 Generating: ${topic}`);
        const relevantSources = this.getRelevantSources(domainSlug, topic);
        for (const sourceUrl of relevantSources) {
          await ragPipeline.run({
            sourceUrl,
            sourceType: this.detectSourceType(sourceUrl),
            domain: domainSlug,
          });
        }
      }
      job.status = 'completed';
      job.completedAt = new Date();
      return job;
    } catch (error: any) {
      job.status = 'failed';
      job.error = error.message;
      job.completedAt = new Date();
      return job;
    }
  }

  private getRelevantSources(domainSlug: string, topic: string): string[] {
    const config = DOMAIN_CONTENT_SOURCES[domainSlug];
    if (!config) return [];
    
    // In production, match topics to specific sources
    // For now, return all sources for the domain
    return config.sources;
  }

  private detectSourceType(url: string): 'webpage' | 'github' | 'youtube' | 'document' | 'video' {
    if (url.includes('github.com')) return 'github';
    if (url.includes('youtube.com') || url.includes('youtu.be')) return 'youtube';
    if (url.endsWith('.pdf') || url.endsWith('.doc')) return 'document';
    if (url.endsWith('.mp4') || url.endsWith('.avi')) return 'video';
    return 'webpage';
  }

  getJobStatus(domainSlug: string): ContentGenerationJob | undefined {
    return this.jobs.get(domainSlug);
  }

  getAllJobStatuses(): ContentGenerationJob[] {
    return Array.from(this.jobs.values());
  }

  getIsRunning(): boolean {
    return this.isRunning;
  }
}

export const contentScheduler = new ContentScheduler();
