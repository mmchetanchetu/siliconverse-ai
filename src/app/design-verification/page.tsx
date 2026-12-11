'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Code2, Play, FileCode, Terminal, GraduationCap, Bug, AlertTriangle } from 'lucide-react';
import { VERILOG_EXAMPLES, UVM_EXAMPLES, UART_EXAMPLES } from '@/lib/dv-examples';

export default function DesignVerificationPage() {
  const [selectedExample, setSelectedExample] = useState<string | null>('verilog-combinational');
  const [tab, setTab] = useState<'verilog' | 'uvm' | 'project'>('verilog');

  const verilogExamples = VERILOG_EXAMPLES as any[];
  const uvmExamples = UVM_EXAMPLES as any[];
  const uartExample = UART_EXAMPLES as any;

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar />
      <Navigation />

      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-2">Design Verification</h2>
              <p className="text-gray-400">
                Learn Design Verification with SystemVerilog, UVM, assertions, and coverage.
                Hands-on code examples and interview preparation.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setTab('verilog')}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  tab === 'verilog' ? 'bg-blue-500 text-navy-900' : 'bg-white/10 text-gray-400 hover:bg-white/5'
                }`}
              >
                RTL Design
              </button>
              <button
                onClick={() => setTab('uvm')}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  tab === 'uvm' ? 'bg-blue-500 text-navy-900' : 'bg-white/10 text-gray-400 hover:bg-white/5'
                }`}
              >
                UVM Verification
              </button>
              <button
                onClick={() => setTab('project')}
                className="px-4 py-2 rounded-lg font-medium bg-gradient-electric text-navy-900"
              >
                Complete Project
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Sidebar - Topic List */}
            <div className="lg:col-span-4 space-y-4">
              <GlassCard className="p-6">
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-blue-400" />
                  Learning Modules
                </h3>
                <div className="space-y-2">
                  {tab === 'verilog' && verilogExamples.map((ex) => (
                    <div
                      key={ex.id}
                      onClick={() => setSelectedExample(ex.id)}
                      className={`flex items-center gap-3 p-3 rounded-lg transition-all cursor-pointer ${
                        selectedExample === ex.id
                          ? 'bg-blue-500/20 border-blue-500 text-blue-400'
                          : 'bg-white/5 border-white/10 hover:bg-white/5 hover:border-white/20'
                      }`}
                    >
                      <Code2 className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium">{ex.title}</span>
                      <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-blue-400 border border-blue-500/20">
                        {ex.difficulty}
                      </span>
                    </div>
                  ))}
                  {tab === 'uvm' && uvmExamples.map((ex) => (
                    <div
                      key={ex.id}
                      onClick={() => setSelectedExample(ex.id)}
                      className={`flex items-center gap-3 p-3 rounded-lg transition-all cursor-pointer ${
                        selectedExample === ex.id
                          ? 'bg-blue-500/20 border-blue-500 text-blue-400'
                          : 'bg-white/5 border-white/10 hover:bg-white/5 hover:border-white/20'
                      }`}
                    >
                      <Play className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium">{ex.title}</span>
                      <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-blue-400 border border-blue-500/20">
                        {ex.difficulty}
                      </span>
                    </div>
                  ))}
                  {tab === 'project' && (
                    <div className="flex items-center gap-3 p-3 rounded-lg border border-white/10 bg-blue-500/20 text-blue-400 cursor-pointer">
                      <Terminal className="w-4 h-4" />
                      <span className="text-sm font-medium">UART Transmitter + UVM Testbench</span>
                    </div>
                  )}
                </div>
              </GlassCard>
            </div>

            {/* Main Content */}
            <div className="lg:col-span-8 space-y-6">
              {/* Selected Content */}
              <div className="bg-navy-800/50 border border-white/10 rounded-xl p-0 overflow-hidden">
                {/* Header */}
                <div className="p-6 border-b border-white/10 flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-white mb-1">
                      {selectedExample ? 
                        (tab === 'verilog' ? verilogExamples.find(e => e.id === selectedExample)?.title : 
                         tab === 'uvm' ? uvmExamples.find(e => e.id === selectedExample)?.title : 
                         'UART Transmitter + UVM Testbench')
                      : 'Select a topic'
                    }</h2>
                    <p className="text-sm text-gray-400">
                      {selectedExample ?
                        (tab === 'verilog' ? verilogExamples.find(e => e.id === selectedExample)?.explanation :
                         tab === 'uvm' ? uvmExamples.find(e => e.id === selectedExample)?.explanation :
                         'Complete UART transmitter with UVM verification testbench')
                        : 'Select a topic from the left to view code and explanations'
                      }
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button className="px-3 py-1 rounded bg-white/10 text-white text-xs border border-white/20 hover:bg-white/20">
                      Copy Code
                    </button>
                    <button className="px-3 py-1 rounded bg-white/10 text-white text-xs border border-white/20 hover:bg-white/20">
                      Download
                    </button>
                  </div>
                </div>

                {/* Code Editor */}
                <div className="bg-black p-6 overflow-auto">
                  <pre className="text-sm font-mono text-green-400 leading-relaxed">
                    {selectedExample ?
                      (tab === 'verilog' ? verilogExamples.find(e => e.id === selectedExample)?.code :
                         tab === 'uvm' ? uvmExamples.find(e => e.id === selectedExample)?.code :
                         UART_EXAMPLES.design.code)
                      : '// Select a topic to see code'
                    }
                  </pre>
                </div>

                {/* Explanation */}
                <div className="p-6">
                  <h3 className="text-lg font-bold text-white mb-3">Key Concepts</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedExample ?
                      (tab === 'verilog' ? verilogExamples.find(e => e.id === selectedExample)?.keyConcepts :
                         tab === 'uvm' ? uvmExamples.find(e => e.id === selectedExample)?.keyConcepts :
                         UART_EXAMPLES.design.keyConcepts)
                      : []
                    }.map((concept: string) => (
                      <span key={concept} className="px-2 py-1 rounded bg-white/10 text-blue-400 border border-blue-500/20 text-xs">
                        {concept}
                      </span>
                    ))}
                  </div>

                  <div className="mt-6">
                    <h3 className="text-lg font-bold text-white mb-3">Real World Application</h3>
                    <p className="text-gray-300">
                      {selectedExample ?
                        (tab === 'verilog' ? verilogExamples.find(e => e.id === selectedExample)?.realWorldUse :
                         tab === 'uvm' ? uvmExamples.find(e => e.id === selectedExample)?.realWorldUse :
                         UART_EXAMPLES.design.realWorldUse)
                        : ''
                      }
                    </p>
                  </div>
                </div>
              </div>

              {/* UART Project Preview */}
              {tab === 'project' && (
                <GlassCard className="p-6">
                  <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                    <Terminal className="w-5 h-5 text-green-400" />
                    Complete UART Transmitter Project
                  </h3>
                  <p className="text-gray-400 mb-6">
                    Complete UART transmitter with SystemVerilog testbench and UVM verification environment.
                    Includes baud rate generator, state machine, shift register, and full UVM testbench.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <GlassCard className="p-4">
                      <h4 className="font-bold text-white mb-2">RTL Design</h4>
                      <div className="text-sm text-gray-300 mb-4">
                        UART transmitter with:
                        <ul className="text-sm text-gray-400 ml-4 list-disc space-y-1">
                          <li>Baud rate generator</li>
                          <li>FSM control</li>
                          <li>Shift register</li>
                          <li>Start/stop bits</li>
                        </ul>
                      </div>
                      <pre className="text-xs font-mono text-green-400 overflow-auto">
`module uart_tx #(
  parameter DATA_WIDTH = 8,
  parameter BAUD_DIVISOR = 104
) (
  input  wire clk,
  input  wire rst_n,
  input  wire tx_start,
  input  wire [DATA_WIDTH-1:0] tx_data,
  output reg  tx_line,
  output reg  tx_busy
);
// 2-state FSM: IDLE, TRANSMIT
// Baud rate counter for timing
// Shift register for data output
endmodule`
                      </pre>
                    </GlassCard>
                    <GlassCard className="p-4">
                      <h4 className="font-bold text-white mb-2">UVM Testbench</h4>
                      <div className="text-sm text-gray-300 mb-4">
                        Complete UVM environment:
                        <ul className="text-sm text-gray-400 ml-4 list-disc space-y-1">
                          <li>UVM sequence for random data</li>
                          <li>Driver to drive DUT signals</li>
                          <li>Monitor to observe DUT outputs</li>
                          <li>Scoreboard to verify correctness</li>
                        </ul>
                      </div>
                      <pre className="text-xs font-mono text-green-400 overflow-auto">
`class uart_tx_sequence extends uvm_sequence #(uart_packet);
  `uvm_object_utils(uart_tx_sequence)
  virtual task body();
    for (int i = 0; i < 20; i++) begin
      pkt = uart_packet::type_id::create("pkt");
      start_item(pkt);
      assert(pkt.randomize());
      finish_item(pkt);
    end
  endtask
endmodule`
                      </pre>
                    </GlassCard>
                  </div>

                  <div className="flex gap-3">
                    <button
                      className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center gap-2"
                    >
                      <Play className="w-4 h-4 mr-2" />
                      Run Simulation
                    </button>
                    <button
                      className="px-6 py-3 border border-white/10 bg-navy-800/50 text-white font-bold rounded-lg hover:bg-white/5 transition-all flex items-center gap-2"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download Project
                    </button>
                  </div>
                </GlassCard>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}