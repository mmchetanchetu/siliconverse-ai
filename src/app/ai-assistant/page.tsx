'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Code2, Send } from 'lucide-react';

export default function AIAssistantPage() {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: "Hello! I'm SiliconVerse AI, your VLSI learning assistant. Ask me anything about VLSI topics like Design Verification, RTL Design, Physical Design, Analog Layout, STA, DFT, FPGA, and Embedded Systems. I can explain at beginner, intermediate, or industry level.",
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeLevel, setActiveLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');

  const levels = ['beginner', 'intermediate', 'advanced'] as const;

  const sendMessage = async () => {
    const question = input.trim();
    if (!question || loading) return;

    const userMsg: { role: 'user'; content: string } = { role: 'user', content: question };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          domain: 'design-verification',
          experience_level: activeLevel,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || `Request failed (${res.status})`);
      }
      const payload = json.data || {};
      const levelKey =
        activeLevel === 'beginner'
          ? 'beginner_explanation'
          : activeLevel === 'intermediate'
          ? 'intermediate_explanation'
          : 'industry_explanation';
      const content =
        payload[levelKey] ||
        payload.beginner_explanation ||
        payload.explanation ||
        payload.content ||
        payload.response ||
        'No response received';

      const assistantMsg: { role: 'assistant'; content: string } = {
        role: 'assistant',
        content: typeof content === 'string' ? content : JSON.stringify(content),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setMessages((prev) => [...prev, { role: 'assistant', content: `Error: ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-white mb-2">AI Learning Assistant</h1>
              <p className="text-gray-400">
                Ask me anything about VLSI topics like Design Verification, RTL Design, Physical Design, Analog Layout, STA, DFT, FPGA, and Embedded Systems, and Computer Architecture.
              </p>
            </div>
            <div className="flex gap-2">
              {levels.map((level) => (
                <button
                  key={level}
                  onClick={() => setActiveLevel(level)}
                  className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                    activeLevel === level
                      ? 'bg-blue-500 text-navy-900'
                      : 'bg-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20 border border-white/10'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <GlassCard className="lg:col-span-4 p-6 h-[70vh] flex flex-col overflow-hidden">
              <div className="p-6 border-b border-white/10 flex items-center justify-between">
                <h2 className="text-lg font-bold">AI Assistant</h2>
                <div className="flex gap-2">
                  {levels.map((level) => (
                    <button
                      key={level}
                      onClick={() => setActiveLevel(level)}
                      className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                        activeLevel === level
                          ? 'bg-blue-500 text-navy-900'
                          : 'bg-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20 border border-white/10'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                    <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0">
                      <div className={`w-full h-full rounded-full flex items-center justify-center text-xs font-bold ${
                        msg.role === 'user' ? 'bg-blue-500 text-navy-900' : 'bg-green-500 text-white'
                      }`}>
                        {msg.role === 'user' ? 'U' : 'AI'}
                      </div>
                    </div>
                    <div
                      data-testid="chat-message"
                      data-role={msg.role}
                      className={`max-w-[80%] p-4 rounded-xl whitespace-pre-wrap ${msg.role === 'user' ? 'bg-blue-500/20 text-white ml-auto' : 'bg-white/10 text-gray-300'}`}
                    >
                      {msg.content}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex gap-4 animate-pulse">
                    <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400">
                      <Code2 className="w-4 h-4" />
                    </div>
                    <div className="h-8 w-3/4 bg-navy-800/50 rounded-lg" />
                  </div>
                )}
              </div>
            </GlassCard>

            <div className="border-t border-white/10 p-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  data-testid="chat-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                  placeholder="Ask about UVM, STA, RTL, Physical Design..."
                  className="flex-1 px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                />
                <button
                  type="button"
                  aria-label="Send message"
                  onClick={sendMessage}
                  disabled={!input.trim() || loading}
                  className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center gap-2"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
            </div>
          </div>
        </div>
      </div>
  );
}
