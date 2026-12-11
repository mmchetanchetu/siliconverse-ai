'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Code2, Play, Stop, Mic, MicOff, RefreshCw } from 'lucide.react';

export default function AIAssistantPage() {
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([
    {
      role: 'assistant',
      content: 'Hello! I\'m SiliconVerse AI, your VLSI learning assistant. Ask me anything about Design Verification, RTL, Physical Design, STA, DFT, Analog Layout, FPGA, Embedded Systems, or Computer Architecture.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const sendMessage = async () => {
    if (!input.trim()) return;
    const userMsg = { role: 'user', content: input };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: input, domain: 'design-verification', experience_level: 'intermediate' }),
      });
      const data = await res.json();
      setMessages((prev) => [...prev, { role: 'assistant', content: data.response || data.answer || 'No response received' }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', content: 'Error: ' + err.message }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-3xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-white mb-1">AI Learning Assistant</h1>
              <p className="text-gray-400">Ask any VLSI question — I explain at beginner, intermediate, and industry levels.</p>
            </div>
            <div className="flex gap-2">
              {['beginner', 'intermediate', 'industry'].map((level) => (
                <button key={level} className="px-3 py-1 rounded text-xs font-medium border border-white/10 text-gray-300 hover:bg-white/5 hover:text-white transition-colors">
                  {level}
                </button>
              ))}
            </div>
          </div>

          {/* Chat Area */}
          <div className="h-[60vh] bg-navy-800/50 border border-white/10 rounded-lg p-6 overflow-y-auto flex flex-col gap-4 mb-6">
            {messages.map((msg, i) => (
              <div key={i} className={`flex items-start gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  msg.role === 'user' ? 'bg-blue-500 text-navy-900' : 'bg-green-500/20 text-green-400'
                } text-xs font-bold`}>
                  {msg.role === 'user' ? 'U' : 'AI'}
                </div>
                <div className={`max-w-[80%] p-4 rounded-xl ${
                  msg.role === 'user' ? 'bg-blue-500/20 text-white ml-auto' : 'bg-white/10 text-gray-300'
                }`}>
                  {msg.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 p-4">
                <div className="w-4 h-4 bg-blue-500/20 flex items-center justify-center rounded-full animate-pulse">
                  <div className="w-2 h-4 bg-blue-400 rounded-full animate-pulse" />
                </div>
                <span className="text-sm text-blue-400">AI is thinking...</span>
              </div>
            )}
          </div>

          {/* Input Area */}
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
              placeholder="Ask about UVM, STA, assertions, UVM Register Model..."
              className="flex-1 px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
            />
            <button
              onClick={sendMessage}
              disabled={loading}
              className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-lg hover:scale-[1.02] transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Code2 className="w-4 h-4 mr-2" />
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
