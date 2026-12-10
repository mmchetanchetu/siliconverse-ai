'use client';

import { useState, useEffect } from 'react';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Send, BookOpen } from 'lucide-react';

interface Message { role: 'user' | 'assistant'; content: string; level?: string; explanation?: any }

export default async function AIAssistantPage() {
  const session = await getServerSession(authOptions);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeLevel, setActiveLevel] = useState('beginner');

  useEffect(() => {
    setMessages([{ role: 'assistant', content: "Hi! I'm your SiliconVerse AI tutor. Ask me anything about VLSI — I'll explain at beginner, intermediate, and industry levels." }]);
  }, []);

  async function sendMessage() {
    if (!input.trim()) return;
    const userMsg: Message = { role: 'user', content: input };
    setMessages([...messages, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: input, domain: 'design-verification', experience_level: 'beginner' }),
      });
      const data = await res.json();
      setMessages([...messages, userMsg, { role: 'assistant', content: data.beginner_explanation || 'No response', explanation: data }]);
    } catch (err: any) {
      setMessages([...messages, userMsg, { role: 'assistant', content: `Error: ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  }

  const explanation = messages.findLast((m) => m.explanation)?.explanation;

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Topbar user={session?.user as any} />
      <Navigation />

      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-5xl mx-auto">
          <h1 className="text-3xl font-bold mb-8">AI Learning Assistant</h1>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8">
              <GlassCard className="h-[600px] flex flex-col overflow-hidden">
                <div className="p-6 border-b border-white/10 flex items-center justify-between">
                  <h2 className="font-semibold">Ask SiliconVerse AI</h2>
                  <div className="flex gap-2">
                    {['beginner', 'intermediate', 'industry'].map((l) => (
                      <button
                        key={l}
                        onClick={() => setActiveLevel(l)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${activeLevel === l ? 'bg-blue-500 text-navy-900' : 'bg-white/10 text-gray-400'}`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  {messages.map((m, i) => (
                    <div key={i} className={`flex gap-4 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                      <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0">
                        <div className={`w-full h-full rounded-full flex items-center justify-center text-xs font-bold ${m.role === 'user' ? 'bg-blue-500 text-navy-900' : 'bg-green-500 text-white'}`}>
                          {m.role === 'user' ? 'U' : 'AI'}
                        </div>
                      </div>
                      <div className={`max-w-[85%] p-4 rounded-xl ${m.role === 'user' ? 'bg-blue-500/20 text-white ml-auto' : 'bg-navy-800 text-gray-200'}`}>
                        {m.content}
                      </div>
                    </div>
                  ))}
                  {loading && <div className="flex gap-4"><div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center shrink-0"><div className="bg-green-500 text-white text-xs font-bold">AI</div></div><div className="bg-navy-800 p-4 rounded-xl animate-pulse w-3/4" /></div>}
                </div>
                <div className="p-4 border-t border-white/10">
                  <div className="flex gap-2">
                    <input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                      placeholder="Ask about UVM, STA, assertions..."
                      className="flex-1 px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                    <button onClick={sendMessage} disabled={loading} className="px-6 py-3 bg-gradient-electric text-navy-900 font-semibold rounded-xl disabled:opacity-50 hover:scale-[1.02] transition-all">
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </GlassCard>
            </div>

            <div className="lg:col-span-4 space-y-6">
              {explanation ? (
                <>
                  <GlassCard className="p-6">
                    <h3 className="font-bold text-lg mb-4">{activeLevel.charAt(0).toUpperCase() + activeLevel.slice(1)} Explanation</h3>
                    <div className="text-gray-300 whitespace-pre-line">{explanation[`${activeLevel}_explanation`] || explanation.beginner_explanation || 'Select a level'}</div>
                  </GlassCard>
                  {explanation.key_concepts && explanation.key_concepts.length > 0 && (
                    <GlassCard className="p-6">
                      <h3 className="font-bold text-lg mb-4">Key Concepts</h3>
                      <div className="flex flex-wrap gap-2">
                        {explanation.key_concepts.map((c: string, i: number) => (
                          <span key={i} className="px-2 py-1 rounded bg-white/10 text-xs text-blue-400 border border-blue-500/20">{c}</span>
                        ))}
                      </div>
                    </GlassCard>
                  )}
                  {explanation.diagram_svg && (
                    <GlassCard className="p-6">
                      <h3 className="font-bold text-lg mb-4">Diagram</h3>
                      <div className="h-64 overflow-auto border border-white/10 rounded-lg bg-navy-800/50" dangerouslySetInnerHTML={{ __html: explanation.diagram_svg }} />
                    </GlassCard>
                  )}
                </>
              ) : (
                <GlassCard className="p-16 text-center">
                  <BookOpen className="w-12 h-12 mx-auto text-gray-600 mb-4" />
                  <h3 className="font-bold text-lg mb-2">Ask a question to get started</h3>
                  <p className="text-gray-400">I'll generate explanations, diagrams, and code examples for any VLSI topic.</p>
                </GlassCard>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
