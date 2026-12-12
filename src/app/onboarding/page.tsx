'use client';

import { useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { ArrowRight, ChevronLeft, ChevronRight, GraduationCap, Briefcase, Rocket } from 'lucide-react';

interface OnboardingStep {
  id: number;
  title: string;
  description: string;
}

const STEPS: OnboardingStep[] = [
  {
    id: 1,
    title: 'Welcome',
    description: 'Tell us about yourself and your goals',
  },
  {
    id: 2,
    title: 'Experience Level',
    description: "What's your current experience with VLSI?",
  },
  {
    id: 3,
    title: 'Choose Domain',
    description: 'Select your primary area of interest',
  },
  {
    id: 4,
    title: 'Career Goals',
    description: 'What are you preparing for?',
  },
];

const DOMAINS = [
  { id: 'design-verification', name: 'Design Verification', icon: '🔍', iconColor: 'text-blue-400' },
  { id: 'rtl-design', name: 'RTL Design', icon: '⚡', iconColor: 'text-cyan-400' },
  { id: 'physical-design', name: 'Physical Design', icon: '📐', iconColor: 'text-emerald-400' },
  { id: 'analog-layout', name: 'Analog Layout', icon: '🔌', iconColor: 'text-blue-400' },
  { id: 'sta', name: 'STA', icon: '⏱️', iconColor: 'text-blue-400' },
  { id: 'dft', name: 'DFT', icon: '🧪', iconColor: 'text-emerald-400' },
  { id: 'fpga', name: 'FPGA', icon: '🔧', iconColor: 'text-blue-400' },
  { id: 'ai-semiconductor', name: 'AI for Semiconductor', icon: '🤖', iconColor: 'text-emerald-400' },
];

export default function OnboardingPage() {
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedDomain, setSelectedDomain] = useState(null);
  const [experienceLevel, setExperienceLevel] = useState('');
  const [careerGoal, setCareerGoal] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isLastStep = currentStep === STEPS.length;
  const canProceed = currentStep === 1 || selectedDomain || (currentStep === 2 && experienceLevel) || (currentStep === 3 && selectedDomain) || (currentStep === 4 && careerGoal);

  const handleNext = () => {
    if (canProceed) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500));
      window.location.href = '/dashboard';
    } catch (err) {
      alert('Failed to save profile. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-2xl mx-auto">
          {/* Progress Bar */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-sm font-medium text-gray-400">Step {currentStep} of {STEPS.length}</span>
            </div>
            <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-blue-500 to-emerald-400" style={{ width: `${(currentStep / STEPS.length) * 100}%` }} />
            </div>
          </div>

          <div className="max-w-lg mx-auto">
            {/* Step Header */}
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400">
                  <span className="text-xl font-bold">{currentStep}</span>
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-white">{STEPS[currentStep - 1].title}</h2>
                  <p className="text-sm text-gray-400">{STEPS[currentStep - 1].description}</p>
                </div>
              </div>

              {/* Step Content */}
              {currentStep === 1 && (
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400">
                    <Rocket className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white mb-2">Welcome to SiliconVerse AI!</h3>
                    <p className="text-gray-400">
                      We'll help you build a personalized learning path based on your experience and career goals. Let's get started!
                    </p>
                  </div>
                </div>
              )}

              {currentStep === 2 && (
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { id: 'beginner', name: 'Beginner', desc: 'New to VLSI, learning fundamentals' },
                    { id: 'intermediate', name: 'Intermediate', desc: 'Some experience, building skills' },
                    { id: 'senior', name: 'Senior', description: 'Experienced, looking to advance' },
                    { id: 'architect', name: 'Architect', description: 'Experienced, leading teams' },
                  ].map((exp) => (
                    <button
                      key={exp.id}
                      onClick={() => setExperienceLevel(exp.id)}
                      className={experienceLevel === exp.id ? 'w-full p-4 rounded-xl border border-white/10 text-left text-left bg-blue-500/10 border-blue-500 text-blue-400' : 'w-full p-4 rounded-xl border border-white/10 text-left text-left hover:bg-white/5 hover:text-white transition-colors'}
                    >
                      <div className="flex items-center gap-2 flex-col">
                        <span className={`text-xl ${experienceLevel === exp.id ? 'text-blue-400' : 'text-gray-400'}`}>
                          {exp.id === 'beginner' ? '🌱' : exp.id === 'intermediate' ? '🌿' : exp.id === 'senior' ? '🌳' : '🌲'}
                        </span>
                        <span className="text-sm font-medium">{exp.name}</span>
                        <span className="text-xs text-gray-500 mt-1">{exp.name === 'beginner' ? 'New to VLSI, learning fundamentals' : exp.name === 'intermediate' ? 'Some experience, building skills' : exp.name === 'senior' ? 'Experienced, looking to advance' : 'Experienced, leading teams'}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {currentStep === 3 && (
                <div className="grid grid-cols-3 gap-4">
                  {DOMAINS.map((domain) => (
                    <button
                      key={domain.id}
                      onClick={() => setSelectedDomain(domain.id)}
                      className={`flex flex-col items-center gap-2 p-3 rounded-lg border transition-all cursor-pointer ${
                        selectedDomain === domain.id
                          ? 'bg-blue-500/20 border-blue-500 text-blue-400'
                          : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/5 hover:border-white/20'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-2 ${domain.color === 'blue-400' ? 'bg-blue-500/10 text-blue-400' : domain.color === 'green-400' ? 'bg-green-500/10 text-green-400' : 'bg-purple-500/10 text-purple-400'}`}>
                        {domain.icon}
                      </div>
                      <span className="text-sm font-medium text-white">{domain.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {currentStep === 4 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-gray-300">Career Goals</label>
                    <p className="text-xs text-gray-500">What are you preparing for?</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      'DV Engineer at NVIDIA',
                      'RTL Engineer at AMD',
                      'Physical Design at Qualcomm',
                      'Analog Layout at Broadcom',
                      'FPGA Engineer at Xilinx',
                      'SoC Architecture at Apple',
                    ].map((goal) => (
                      <button
                        key={goal}
                        onClick={() => setCareerGoal(goal)}
                        className={`px-4 py-2 rounded-lg border border-white/10 text-sm text-white font-medium transition-all ${
                          careerGoal === goal
                            ? 'bg-blue-500/20 border-blue-500 text-blue-400'
                            : 'bg-white/10 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        {goal}
                      </button>
                    ))}
                  </div>
                  <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-400 mb-2">Custom goal (optional)</label>
                    <input
                      type="text"
                      value={careerGoal}
                      onChange={(e) => setCareerGoal(e.target.value)}
                      placeholder="e.g., ASIC Design at Apple"
                      className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="mt-8 flex justify-between">
              {currentStep > 1 && (
                <button
                  onClick={handleBack}
                  className="px-6 py-3 border border-white/10 bg-white/5 text-gray-300 font-medium rounded-lg hover:bg-white/5 hover:text-white transition-all flex items-center gap-2"
                >
                  <ChevronLeft className="w-4 h-4 mr-2" />
                  Back
                </button>
              )}
              {isLastStep ? (
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting || !careerGoal}
                  className={`flex-1 py-4 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isSubmitting ? <span className="flex items-center gap-2"><svg className="w-4 h-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0L5 12z14 12h4zM4 12c0-3.771 3.058-6.828 6.929-6.928l1.464 1.464a.586.586 0 010 .828l-1.464 1.464A7.972 7.972 0 0113 4.172V12l-1.464 1.464A7.973 7.973 0 014 12z" /></svg> Submitting...
                  </span> : <span>Finish Setup</span>}
                </button>
              ) : (
                <button
                  onClick={handleNext}
                  className="flex-1 py-4 bg-gradient-electric text-navy-900 font-bold rounded-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
                >
                  Next <ChevronRight className="w-4 h-4 ml-2" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
