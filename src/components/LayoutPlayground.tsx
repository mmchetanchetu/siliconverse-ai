'use client';

import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  Square, Plus, Zap, Layout, RotateCw, Trash2, Save, CheckCircle2,
  XCircle, AlertTriangle, Info, HelpCircle, Play, StopWatch,
  ChevronRight, Download, Upload, RefreshCw,
} from 'lucide-react';
import {
  DEVICE_LIBRARY,
  LayoutElement,
  DRCViolation,
  drcChecker,
  SKY130_LAMBDA,
} from '@/lib/layout-rules';

const GRID_SIZE = 20;
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

const CHALLENGES = [
  {
    id: 'inv-layout',
    title: 'Inverter Layout',
    description: 'Draw 1 NMOS + 1 PMOS connected as inverter',
    xp: 50,
    difficulty: 'beginner',
    requirements: { nmos: 1, pmos: 1, contact: 2 },
  },
  {
    id: 'cc-pair',
    title: 'Common Centroid Pair',
    description: 'Create 2×2 common centroid capacitor pair',
    xp: 100,
    difficulty: 'intermediate',
    requirements: { capacitor: 4 },
  },
  {
    id: 'guard-ring',
    title: 'Guard Ring Design',
    description: 'Add guard rings around analog block',
    xp: 75,
    difficulty: 'intermediate',
    requirements: { nmos: 2, contact: 4 },
  },
  {
    id: 'drc-fix',
    title: 'DRC Debugging',
    description: 'Fix layout with DRC violations',
    xp: 150,
    difficulty: 'advanced',
    requirements: { nmos: 2, pmos: 2 },
  },
];

export function LayoutPlayground() {
  const [elements, setElements] = useState<LayoutElement[]>([]);
  const [selectedType, setSelectedType] = useState<string | null>('nmos');
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [violations, setViolations] = useState<DRCViolation[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [showViolations, setShowViolations] = useState(true);
  const [selectedChallenge, setSelectedChallenge] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<any>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const checkedViolations = useMemo(() => drcChecker.check(elements), [elements]);

  useEffect(() => {
    setViolations(checkedViolations);
  }, [checkedViolations]);

  const addElement = useCallback((type: keyof typeof DEVICE_LIBRARY, x: number, y: number) => {
    const device = DEVICE_LIBRARY[type];
    const newElement: LayoutElement = {
      id: `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type: type as LayoutElement['type'],
      x: Math.round(x / GRID_SIZE) * GRID_SIZE,
      y: Math.round(y / GRID_SIZE) * GRID_SIZE,
      width: device.width * GRID_SIZE,
      height: device.height * GRID_SIZE,
      rotation: 0,
      layer: device.ports[0]?.layer || 'metal1',
      connections: [],
    };
    setElements((prev) => [...prev, newElement]);
    setSelectedElementId(newElement.id);
  }, []);

  const deleteElement = useCallback((id: string) => {
    setElements((prev) => prev.filter((el) => el.id !== id));
    setSelectedElementId(null);
  }, []);

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent) => {
      if (!selectedType) return;
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      addElement(selectedType as keyof typeof DEVICE_LIBRARY, x, y);
    },
    [selectedType, addElement]
  );

  const handleElementClick = useCallback(
    (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      setSelectedElementId(id);
    },
    []
  );

  const handleElementDrag = useCallback(
    (id: string, dx: number, dy: number) => {
      setElements((prev) =>
        prev.map((el) => {
          if (el.id === id) {
            return {
              ...el,
              x: Math.round((el.x + dx) / GRID_SIZE) * GRID_SIZE,
              y: Math.round((el.y + dy) / GRID_SIZE) * GRID_SIZE,
            };
          }
          return el;
        })
      );
    },
    []
  );

  const clearAll = useCallback(() => {
    setElements([]);
    setSelectedElementId(null);
  }, []);

  const exportNetlist = useCallback(() => {
    const netlist = elements
      .map((el) => {
        const device = DEVICE_LIBRARY[el.type as keyof typeof DEVICE_LIBRARY];
        return `* ${el.id} ${device.name} x=${el.x / GRID_SIZE}λ y=${el.y / GRID_SIZE}λ w=${el.width / GRID_SIZE}λ h=${el.height / GRID_SIZE}λ`;
      })
      .join('\n');
    const blob = new Blob([netlist], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'layout.netlist';
    a.click();
    URL.revokeObjectURL(url);
  }, [elements]);

  const submitLayout = useCallback(async () => {
    if (!selectedChallenge) return;
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/layout/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: selectedChallenge,
          layoutElements: elements,
          timeSpent: 0,
        }),
      });
      const result = await response.json();
      if (response.ok) {
        setSubmissionResult(result);
      } else {
        alert(result.error?.message || 'Submission failed');
      }
    } catch (err: any) {
      alert(err.message || 'Submission failed');
    } finally {
      setIsSubmitting(false);
    }
  }, [elements, selectedChallenge]);

  const violationCount = violations.length;
  const errorCount = violations.filter((v) => v.severity === 'error').length;

  return (
    <div className="flex flex-col h-full bg-navy-900 text-white">
      {/* Mobile Header */}
      <div className="lg:hidden px-4 py-3 bg-navy-800 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layout className="w-5 h-5 text-blue-400" />
          <h2 className="text-base font-bold text-white">Layout Playground</h2>
        </div>
        <button
          onClick={() => setSelectedType(null)}
          className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-gray-400 hover:text-white"
        >
          <XCircle className="w-4 h-4" />
        </button>
      </div>

      {/* Toolbar - Desktop */}
      {!selectedType && (
        <div className="lg:block px-4 pb-4 bg-navy-800 border-b border-white/10">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <Layout className="w-5 h-5 text-blue-400" />
              <h2 className="text-lg font-bold text-white">Layout Playground</h2>
              <span className="text-xs text-gray-400 bg-navy-900/50 px-2 py-1 rounded border border-white/10">
                SKY130 ({SKY130_LAMBDA}λ = 0.45μm)
              </span>
            </div>

            {/* Challenge Selector */}
            <div className="flex items-center gap-2">
              <select
                value={selectedChallenge || ''}
                onChange={(e) => setSelectedChallenge(e.target.value as any)}
                className="px-3 py-2 rounded-lg border border-white/10 bg-navy-800 text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">Select Challenge</option>
                {CHALLENGES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({challengeDifficultyColor(c.difficulty)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Device Palette */}
          <div className="flex gap-2 overflow-x-auto px-4">
            {Object.entries(DEVICE_LIBRARY).map(([key, device]) => (
              <button
                key={key}
                onClick={() => setSelectedType(key as keyof typeof DEVICE_LIBRARY)}
                disabled={!selectedChallenge}
                className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg border transition-all ${
                  selectedType === key
                    ? 'bg-blue-500/20 border-blue-500 text-blue-400'
                    : selectedChallenge
                    ? 'bg-navy-800/50 border-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20'
                    : 'bg-navy-800/50 border-white/10 text-gray-400 cursor-not-allowed opacity-50'
                }`}
              >
                <div className="w-10 h-10 rounded flex items-center justify-center mb-1" style={{ backgroundColor: device.color + '30' }}>
                  <span className="text-sm">{device.symbol || '□'}</span>
                </div>
                <span className="text-xs font-medium">{device.name}</span>
              </button>
            ))}
          </div>

          {/* Status Bar */}
          <div className="flex items-center justify-between px-4 mt-3">
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-1">
                <Square className="w-4 h-4 text-gray-400" />
                <span className="text-gray-300">{elements.length} elements</span>
              </div>
              <div className="flex items-center gap-1">
                <CheckCircle2 className={`w-4 h-4 ${errorCount === 0 ? 'text-green-400' : 'text-red-400'}`} />
                <span className={`text-sm ${errorCount === 0 ? 'text-green-400' : 'text-red-400'}`}>{errorCount} errors</span>
              </div>
              <div className="flex items-center gap-1">
                <AlertTriangle className={`w-4 h-4 ${violationCount > 0 ? 'text-yellow-400' : 'text-gray-400'}`} />
                <span className={`text-sm ${violationCount > 0 ? 'text-yellow-400' : 'text-gray-400'}`}>{violationCount} DRC issues</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={clearAll}
                className="px-3 py-1.5 rounded-lg border border-white/10 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
              >
                <Trash2 className="w-4 h-4 mr-1" />
                Clear
              </button>
              <button
                onClick={exportNetlist}
                className="px-3 py-1.5 rounded-lg border border-white/10 text-sm text-blue-400 hover:bg-blue-500/10 hover:text-blue-300 transition-colors"
              >
                <Download className="w-4 h-4 mr-1" />
                Export
              </button>
              <button
                onClick={() => setShowViolations(!showViolations)}
                className="px-3 py-1.5 rounded-lg border border-white/10 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-colors"
              >
                <ShowViolationsIcon className="w-4 h-4 mr-1" />
                {showViolations ? 'Hide' : 'Show'} DRC
              </button>
              <button
                onClick={submitLayout}
                disabled={!selectedChallenge || isSubmitting}
                className="px-4 py-2 bg-gradient-electric text-navy-900 font-bold rounded-lg hover:scale-[1.02] transition-all disabled:opacity-50"
              >
                {isSubmitting ? <RefreshCw className="w-4 h-4 mr-1 animate-spin" /> : <Play className="w-4 h-4 mr-1" />}
                Submit Layout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Canvas Area */}
      <div className="flex-1 relative bg-navy-900/50 overflow-hidden min-h-[500px]">
        <div
          ref={canvasRef}
          className="relative w-full h-full cursor-crosshair"
          onClick={handleCanvasClick}
          onMouseDown={(e) => {
            if (e.target === canvasRef.current) {
              setIsDragging(true);
              setDragStart({ x: e.clientX, y: e.clientY });
            }
          }}
          onMouseMove={(e) => {
            if (!isDragging || !selectedElementId) return;
            const dx = e.clientX - dragStart.x;
            const dy = e.clientY - dragStart.y;
            setDragStart({ x: e.clientX, y: e.clientY });
            handleElementDrag(selectedElementId, dx, dy);
          }}
          onMouseUp={() => setIsDragging(false)}
          onTouchStart={(e) => {
            const touch = e.touches[0];
            setIsDragging(true);
            setDragStart({ x: touch.clientX, y: touch.clientY });
          }}
          onTouchMove={(e) => {
            e.preventDefault();
            if (!isDragging || !selectedElementId) return;
            const touch = e.touches[0];
            const dx = touch.clientX - dragStart.x;
            const dy = touch.clientY - dragStart.y;
            setDragStart({ x: touch.clientX, y: touch.clientY });
            handleElementDrag(selectedElementId, dx, dy);
          }}
          onTouchEnd={() => setIsDragging(false)}
        >
          {/* Grid */}
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `
                linear-gradient(${GRID_SIZE}px, rgba(56, 189, 248, 0.05) 1px, transparent 1px),
                linear-gradient(90deg, ${GRID_SIZE}px, rgba(56, 189, 248, 0.05) 1px, transparent 1px)
              `,
              backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
            }}
          />

          {/* Elements */}
          {elements.map((el) => {
            const device = DEVICE_LIBRARY[el.type as keyof typeof DEVICE_LIBRARY];
            const isSelected = selectedElementId === el.id;
            const elementViolations = violations.filter((v) => v.elementId === el.id);
            const hasError = elementViolations.some((v) => v.severity === 'error');

            return (
              <div
                key={el.id}
                className="absolute cursor-pointer"
                style={{
                  left: el.x,
                  top: el.y,
                  width: el.width,
                  height: el.height,
                  touchAction: 'none',
                }}
                onClick={(e) => handleElementClick(e, el.id)}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setIsDragging(true);
                  setDragStart({ x: e.clientX, y: e.clientY });
                }}
                onMouseUp={() => setIsDragging(false)}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  setIsDragging(true);
                  const touch = e.touches[0];
                  setDragStart({ x: touch.clientX, y: touch.clientY });
                }}
                onTouchMove={(e) => {
                  e.preventDefault();
                  if (!isDragging || !selectedElementId) return;
                  const touch = e.touches[0];
                  const dx = touch.clientX - dragStart.x;
                  const dy = touch.clientY - dragStart.y;
                  setDragStart({ x: touch.clientX, y: touch.clientY });
                  handleElementDrag(selectedElementId, dx, dy);
                }}
                onTouchEnd={() => setIsDragging(false)}
              >
                <div
                  className={`rounded-lg p-1 transition-all duration-200 ${
                    isSelected
                      ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-navy-900'
                      : 'border border-white/10'
                  } ${hasError ? 'border-red-500/50' : ''}`}
                  style={{
                    backgroundColor: device.color + '20',
                    borderColor: hasError ? '#ef4444' : 'transparent',
                  }}
                >
                  <div className="flex items-center justify-center h-4 mb-0.5">
                    <span className="text-xs font-bold">{device.symbol || '□'}</span>
                  </div>
                  <div className="flex items-center justify-center">
                    <span className="text-[10px] font-medium text-white">
                      {el.type === 'nmos' ? 'N' : el.type === 'pmos' ? 'P' : el.type.charAt(0).toUpperCase()}
                    </span>
                  </div>
                </div>

                {isSelected && (
                  <>
                    <div className="absolute -top-1 -left-1 w-3 h-3 bg-blue-500 rounded-full border border-white" />
                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-blue-500 rounded-full border border-white" />
                    <div className="absolute -bottom-1 -left-1 w-3 h-3 bg-blue-500 rounded-full border border-white" />
                    <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-blue-500 rounded-full border border-white" />
                  </>
                )}

                {showViolations && elementViolations.length > 0 && (
                  <div className="absolute -top-2 -left-1/2 w-6 h-6 flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  </div>
                )}
              </div>
            );
          })}

          {isDragging && selectedElementId && (
            <div
              className="absolute border-2 border-blue-500/50 rounded-lg"
              style={{
                left: elements.find((el) => el.id === selectedElementId)?.x,
                top: elements.find((el) => el.id === selectedElementId)?.y,
                width: elements.find((el) => el.id === selectedElementId)?.width,
                height: elements.find((el) => el.id === selectedElementId)?.height,
              }}
            />
          )}
        </div>

        {/* Violations Panel - Collapsible */}
        {showViolations && violations.length > 0 && (
          <div className="absolute bottom-0 left-0 right-0 bg-navy-800 border-t border-white/10 p-4 max-h-64 overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400" />
                <h3 className="text-sm font-bold text-white">DRC Violations ({errorCount} errors)</h3>
              </div>
              <button
                onClick={() => setShowViolations(false)}
                className="text-xs text-gray-400 hover:text-white"
              >
                Collapse
              </button>
            </div>
            <div className="space-y-2">
              {violations.map((v) => (
                <div key={v.id} className="flex items-start gap-2 p-2 rounded bg-red-500/10 border border-red-500/20">
                  <XCircle className="w-3 h-3 text-red-400 mt-0.5" />
                  <div className="text-xs text-gray-300">
                    <div className="font-semibold text-red-300">{v.rule}</div>
                    <div className="text-[10px]">{v.message}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Submission Success Overlay */}
      {submissionResult && submissionResult.passed && (
        <div className="absolute inset-0 bg-navy-900/90 z-50 flex items-center justify-center">
          <div className="bg-navy-800 border border-white/10 rounded-xl p-8 max-w-md w-full mx-4 shadow-2xl">
            <div className="flex items-center justify-center mb-4">
              <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center text-green-400 text-4xl">
                ✓
              </div>
            </div>
            <h2 className="text-2xl font-bold text-white text-center mb-2">Challenge Complete!</h2>
            <p className="text-gray-400 text-center mb-6">{submissionResult.feedback}</p>
            <div className="flex items-center justify-center gap-4 mb-6">
              <div className="px-4 py-2 rounded bg-green-500/20 text-green-400 text-sm font-bold">
                +{submissionResult.xpEarned} XP
              </div>
              <div className="px-4 py-2 rounded bg-blue-500/20 text-blue-400 text-sm font-bold">
                Score: {submissionResult.score}/100
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setSubmissionResult(null)}
                className="flex-1 py-3 bg-gradient-electric text-navy-900 font-bold rounded-lg hover:scale-[1.02] transition-all"
              >
                Next Challenge
              </button>
              <button
                onClick={() => setSubmissionResult(null)}
                className="flex-1 py-3 border border-white/10 text-white font-bold rounded-lg hover:bg-white/5 transition-all"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function challengeDifficultyColor(difficulty: string) {
  const colors: Record<string, string> = {
    beginner: 'text-green-400',
    intermediate: 'text-yellow-400',
    advanced: 'text-red-400',
  };
  return colors[difficulty] || 'text-gray-400';
}

function ShowViolationsIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}
