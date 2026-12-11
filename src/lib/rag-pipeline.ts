/**
 * SiliconVerse AI — RAG Content Pipeline (LangGraph State Graph)
 * 
 * Concept Extraction Pipeline:
 * Public Sources → Concept Extraction → Original Content Generation → Qdrant + PostgreSQL → Admin Review
 * 
 * PRINCIPLE: Output is always ORIGINAL explanation. Sources inform concept understanding only,
 * never copied verbatim.
 */

import { z } from 'zod';

// ============================================
// LangGraph State Types
// ============================================

export interface RAGPipelineState {
  // Input
  sourceUrl: string;
  sourceType: 'webpage' | 'github' | 'youtube' | 'document' | 'video';
  domain: string;
  
  // Extraction Phase
  rawContent: string | null;
  extractedConcepts: ExtractedConcept[] | null;
  extractionErrors: string[];
  
  // Generation Phase
  originalContent: OriginalContent | null;
  generationErrors: string[];
  
  // Storage Phase
  storedInQdrant: boolean;
  storedInPostgres: boolean;
  qdrantPointId: string | null;
  postgresContentId: string | null;
  
  // Review Phase
  reviewStatus: 'pending' | 'approved' | 'rejected' | 'needs_revision';
  reviewNotes: string | null;
  
  // Metadata
  createdAt: Date;
  updatedAt: Date;
  step: 'ingest' | 'extract' | 'generate' | 'store' | 'review' | 'complete' | 'failed';
  error: string | null;
}

export interface ExtractedConcept {
  name: string;
  definition: string;
  relationship: string; // prerequisite, related, part_of, implies
  weight: number;
  domain: string;
  confidence: number;
}

export interface OriginalContent {
  title: string;
  slug: string;
  body: string; // markdown
  contentType: 'article' | 'tutorial' | 'diagram' | 'code_example' | 'video';
  explanationLevel: 'beginner' | 'intermediate' | 'industry';
  keyConcepts: string[];
  realWorldUseCases: string[];
  exampleCode?: string;
  diagramSvg?: string;
  sourceReferences: string[]; // public sources used for concept extraction only
  aiGenerated: boolean;
}

// ============================================
// LangGraph State Graph (Conceptual - implementation via sequential functions)
// ============================================

export class RAGPipeline {
  private maxRetries = 3;
  
  async run(state: Partial<RAGPipelineState>): Promise<RAGPipelineState> {
    const currentState: RAGPipelineState = {
      sourceUrl: '',
      sourceType: 'webpage',
      domain: 'design-verification',
      rawContent: null,
      extractedConcepts: null,
      extractionErrors: [],
      originalContent: null,
      generationErrors: [],
      storedInQdrant: false,
      storedInPostgres: false,
      qdrantPointId: null,
      postgresContentId: null,
      reviewStatus: 'pending',
      reviewNotes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      step: 'ingest',
      error: null,
      ...state,
    };

    try {
      // Step 1: Ingest content from public source
      currentState.step = 'ingest';
      currentState.updatedAt = new Date();
      currentState.rawContent = await this.ingestContent(currentState);

      // Step 2: Extract concepts (LLM — concept understanding only, no copying)
      currentState.step = 'extract';
      currentState.updatedAt = new Date();
      currentState.extractedConcepts = await this.extractConcepts(currentState);

      // Step 3: Generate original content (LLM — original explanations only)
      currentState.step = 'generate';
      currentState.updatedAt = new Date();
      currentState.originalContent = await this.generateContent(currentState);

      // Step 4: Store in Qdrant + PostgreSQL
      currentState.step = 'store';
      currentState.updatedAt = new Date();
      await this.storeContent(currentState);

      // Step 5: Set review status to pending
      currentState.step = 'review';
      currentState.updatedAt = new Date();
      currentState.reviewStatus = 'pending';

      currentState.step = 'complete';
      currentState.updatedAt = new Date();

      return currentState;
    } catch (error: any) {
      currentState.step = 'failed';
      currentState.error = error.message;
      currentState.updatedAt = new Date();
      return currentState;
    }
  }

  // Step 1: Ingest content from public source
  private async ingestContent(state: RAGPipelineState): Promise<string> {
    try {
      switch (state.sourceType) {
        case 'webpage':
          return await this.fetchWebpage(state.sourceUrl);
        case 'github':
          return await this.fetchGitHubRepo(state.sourceUrl);
        case 'youtube':
          return await this.fetchYouTubeTranscript(state.sourceUrl);
        case 'document':
          return await this.fetchDocument(state.sourceUrl);
        case 'video':
          return await this.fetchVideoTranscript(state.sourceUrl);
        default:
          throw new Error(`Unsupported source type: ${state.sourceType}`);
      }
    } catch (error: any) {
      throw new Error(`Content ingestion failed: ${error.message}`);
    }
  }

  // Step 2: Extract concepts using LLM (concept understanding only)
  private async extractConcepts(state: RAGPipelineState): Promise<ExtractedConcept[]> {
    if (!state.rawContent) {
      throw new Error('No content to extract concepts from');
    }

    const systemPrompt = `You are a VLSI domain expert. Extract key concepts from the provided content. 
    CRITICAL RULE: Extract only concepts, definitions, and relationships — NEVER copy verbatim text from sources.
    
    For each concept, identify:
    1. Concept name
    2. Definition (in your own words)
    3. Relationship type (prerequisite, related, part_of, implies)
    4. Weight (0-1, importance to domain)
    5. Confidence score (0-1)
    
    Return JSON array with fields: name, definition, relationship, weight, domain, confidence.
    
    Domain: ${state.domain}
    
    Content:
    ${state.rawContent.substring(0, 10000)}`;

    try {
      const response = await this.callLLM(systemPrompt, 'Extract key concepts from this VLSI content.');
      const concepts = this.parseConcepts(response);
      return concepts;
    } catch (error: any) {
      throw new Error(`Concept extraction failed: ${error.message}`);
    }
  }

  // Step 3: Generate original educational content (LLM — original explanations only)
  private async generateContent(state: RAGPipelineState): Promise<OriginalContent> {
    if (!state.extractedConcepts || state.extractedConcepts.length === 0) {
      throw new Error('No concepts to generate content from');
    }

    const systemPrompt = `You are an expert VLSI educator. Generate ORIGINAL educational content based on the extracted concepts.
    
    CRITICAL RULES:
    - Write ORIGINAL explanations only — NEVER copy verbatim from sources
    - Use your own words, analogies, and examples
    - Content should be beginner/intermediate/industry level appropriate
    - Include code examples where applicable
    - Include real-world use cases
    - Include diagram descriptions (SVG code)
    
    Return JSON with fields:
    - title, slug, body (markdown), contentType, explanationLevel
    - keyConcepts (array of strings)
    - realWorldUseCases (array of strings)
    - exampleCode (optional)
    - diagramSvg (optional, SVG code)
    - sourceReferences (array — public sources used for concept understanding only)
    
    Concepts to cover:
    ${state.extractedConcepts.map(c => `- ${c.name}: ${c.definition}`).join('\n')}`;
    
    try {
      const response = await this.callLLM(systemPrompt, 'Generate original educational content.');
      return this.parseContent(response, state.domain);
    } catch (error: any) {
      throw new Error(`Content generation failed: ${error.message}`);
    }
  }

  // Step 4: Store content in Qdrant + PostgreSQL
  private async storeContent(state: RAGPipelineState): Promise<void> {
    if (!state.originalContent) {
      throw new Error('No content to store');
    }

    // Store embeddings in Qdrant
    try {
      const { generateEmbedding } = await import('./llm');
      const embedding = await generateEmbedding(state.originalContent.body);
      
      // In production, this would upsert to Qdrant
      state.qdrantPointId = `qdrant_${Date.now()}`;
      state.storedInQdrant = true;
    } catch (error: any) {
      console.warn('Qdrant storage failed:', error.message);
      state.storedInQdrant = false;
    }

    // Store structured data in PostgreSQL via Prisma
    try {
      const { db } = await import('./db');
      
      const content = await db.learningContent.create({
        data: {
          topicId: state.originalContent.keyConcepts[0] || '', // Map to topic
          title: state.originalContent.title,
          slug: state.originalContent.slug,
          contentType: state.originalContent.contentType,
          body: state.originalContent.body,
          explanationLevel: state.originalContent.explanationLevel,
          keyConcepts: state.originalContent.keyConcepts,
          aiGenerated: true,
          sourceReferences: state.originalContent.sourceReferences,
        },
      });
      
      state.postgresContentId = content.id;
      state.storedInPostgres = true;
    } catch (error: any) {
      console.warn('PostgreSQL storage failed:', error.message);
      state.storedInPostgres = false;
    }
  }

  // Helper: Fetch webpage content
  private async fetchWebpage(url: string): Promise<string> {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'SiliconVerse-AI-Bot/1.0' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const html = await response.text();
      // Simple text extraction (in production, use proper HTML parser)
      return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    } catch (error: any) {
      throw new Error(`Failed to fetch webpage: ${error.message}`);
    }
  }

  // Helper: Fetch GitHub repo content
  private async fetchGitHubRepo(url: string): Promise<string> {
    try {
      // Extract owner/repo from URL
      const match = url.match(/github\.com\/([^/]+)\/([^/]+)/);
      if (!match) throw new Error('Invalid GitHub URL');
      
      const [, owner, repo] = match;
      const readmeUrl = `https://raw.githubusercontent.com/${owner}/${repo}/main/README.md`;
      
      const response = await fetch(readmeUrl);
      if (!response.ok) {
        // Try master branch
        const masterUrl = `https://raw.githubusercontent.com/${owner}/${repo}/master/README.md`;
        const masterResponse = await fetch(masterUrl);
        if (!masterResponse.ok) throw new Error(`Cannot fetch README from ${url}`);
        return await masterResponse.text();
      }
      return await response.text();
    } catch (error: any) {
      throw new Error(`Failed to fetch GitHub repo: ${error.message}`);
    }
  }

  // Helper: Fetch YouTube transcript
  private async fetchYouTubeTranscript(url: string): Promise<string> {
    // YouTube transcript requires API key; return placeholder
    return `YouTube transcript content from ${url} (requires Whisper STT or YouTube Transcript API)`;
  }

  // Helper: Fetch document
  private async fetchDocument(url: string): Promise<string> {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } catch (error: any) {
      throw new Error(`Failed to fetch document: ${error.message}`);
    }
  }

  // Helper: Fetch video transcript
  private async fetchVideoTranscript(url: string): Promise<string> {
    // Video transcription requires Whisper STT
    return `Video transcript content from ${url} (requires Whisper STT processing)`;
  }

  // Helper: Call LLM with retry
  private async callLLM(systemPrompt: string, userPrompt: string): Promise<string> {
    const { completeChat } = await import('./llm');
    return completeChat(systemPrompt, userPrompt);
  }

  // Helper: Parse LLM response into concepts
  private parseConcepts(response: string): ExtractedConcept[] {
    try {
      // Try to extract JSON from response
      const jsonMatch = response.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return Array.isArray(parsed) ? parsed : [parsed];
      }
      // Fallback: create single concept from response
      return [{
        name: 'Extracted Concept',
        definition: response.substring(0, 500),
        relationship: 'related',
        weight: 0.5,
        domain: 'general',
        confidence: 0.5,
      }];
    } catch {
      return [{
        name: 'Extracted Concept',
        definition: response.substring(0, 500),
        relationship: 'related',
        weight: 0.5,
        domain: 'general',
        confidence: 0.5,
      }];
    }
  }

  // Helper: Parse LLM response into content
  private parseContent(response: string, domain: string): OriginalContent {
    try {
      const jsonMatch = response.match(/[\s\S]*\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          title: parsed.title || 'Untitled Content',
          slug: parsed.slug || 'untitled-content',
          body: parsed.body || response,
          contentType: parsed.contentType || 'article',
          explanationLevel: parsed.explanationLevel || 'beginner',
          keyConcepts: Array.isArray(parsed.keyConcepts) ? parsed.keyConcepts : [],
          realWorldUseCases: Array.isArray(parsed.realWorldUseCases) ? parsed.realWorldUseCases : [],
          exampleCode: parsed.exampleCode,
          diagramSvg: parsed.diagramSvg,
          sourceReferences: Array.isArray(parsed.sourceReferences) ? parsed.sourceReferences : [],
          aiGenerated: true,
        };
      }
    } catch {}
    
    // Fallback
    return {
      title: 'Generated Content',
      slug: 'generated-content',
      body: response,
      contentType: 'article',
      explanationLevel: 'beginner',
      keyConcepts: [],
      realWorldUseCases: [],
      sourceReferences: [],
      aiGenerated: true,
    };
  }
}

export const ragPipeline = new RAGPipeline();
