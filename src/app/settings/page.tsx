'use client';

import { useState, useEffect } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Save, User, Mail, Lock, Shield, Palette, Globe, Info, Donut, TrendingUp } from 'lucide-react';

export default function SettingsPage() {
  const [user, setUser] = useState({
    full_name: 'Jane Engineer',
    email: 'jane.doe@example.com',
    domain: 'Design Verification',
    experience_level: 'Intermediate',
    career_goals: ['DV Engineer at NVIDIA', 'STA Expert'],
    bio: 'VLSI engineer specializing in Design Verification and UVM methodology.',
  });
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [changePassword, setChangePassword] = useState(false);
  const [theme, setTheme] = useState('dark');
  const [language, setLanguage] = useState('en');
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(true);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    // Submit profile updates to API
    console.log('Saving profile:', { full_name: user.full_name, email: user.email, domain: user.domain, experience_level: user.experience_level, career_goals: user.career_goals, bio: user.bio });
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    // Submit password change to API
    console.log('Changing password...');
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-white mb-1">Settings</h1>
              <p className="text-gray-400 text-sm">Manage your account settings and preferences.</p>
            </div>
          </div>

          {/* Profile Section */}
          <GlassCard className="p-8 mb-8">
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-blue-400 mr-2" />
              Profile Information
            </h2>
            <form onSubmit={handleSaveProfile} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="text-sm font-medium text-gray-400 mb-1 block">Full Name</label>
                  <input
                    type="text"
                    value={user.full_name}
                    onChange={(e) => setUser({ ...user, full_name: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="John Doe"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-400 mb-1 block">Email</label>
                  <input
                    type="email"
                    value={user.email}
                    disabled
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800/50 text-white text-gray-300 focus:ring-2 focus:ring-blue-500 outline-none cursor-not-allowed"
                    placeholder="name@example.com"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-sm font-medium text-gray-400">Domain</label>
                  <select
                    value={user.domain}
                    onChange={(e) => setUser({ ...user, domain: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="design-verification">Design Verification</option>
                    <option value="rtl-design">RTL Design</option>
                    <option value="physical-design">Physical Design</option>
                    <option value="analog-layout">Analog Layout</option>
                    <option value="analog-design">Analog Design</option>
                    <option value="digital-design">Digital Design</option>
                    <option value="sta">STA</option>
                    <option value="dft">DFT</option>
                    <option value="fpga">FPGA</option>
                    <option value="embedded">Embedded Systems</option>
                    <option value="architecture">Computer Architecture</option>
                    <option value="soc">SoC Design</option>
                    <option value="lowpower">Low Power Verification</option>
                    <option value="emulation">Emulation & Prototyping</option>
                    <option value="linux">Linux & Scripting for VLSI</option>
                    <option value="python">Python Automation for VLSI</option>
                    <option value="ai-semiconductor">AI for Semiconductor Engineering</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-400 mb-1 block">Experience Level</label>
                  <select
                    value={user.experience_level}
                    onChange={(e) => setUser({ ...user, experience_level: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="senior">Senior</option>
                    <option value="lead">Lead Engineer</option>
                    <option value="architect">Architect</option>
                  </select>
                </div>
              </div>
              <div className="mt-6">
                <h4 className="font-medium text-white mb-2">Career Goals</h4>
                <div className="flex flex-wrap gap-2">
                  {(user.career_goals || []).map((goal, idx) => (
                    <span key={idx} className="px-2 py-1 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 text-sm">
                      {goal}
                    </span>
                  ))}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      className="w-full px-3 py-2 rounded-lg border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                      placeholder="Add a career goal..."
                      onChange={(e) => setUser({ ...user, career_goals: [...(user.career_goals || []), e.target.value] })}
                    />
                  </div>
                </div>
                <div className="mt-4">
                  <label className="text-sm font-medium text-gray-400 mb-1">Bio</label>
                  <textarea
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                    value={user.bio || ''}
                    onChange={(e) => setUser({ ...user, bio: e.target.value })}
                    placeholder="Tell us about yourself and your VLSI experience..."
                    rows={3}
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-lg hover:scale-[1.02] transition-all flex items-center gap-2"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Save Profile
                </button>
              </div>
            </form>
            </GlassCard>

            {/* Password Change */}
            <GlassCard className="p-6 mt-6">
              <h3 className="font-bold text-white mb-4 flex items-center gap-2">
                <Lock className="w-5 h-5 text-blue-400" />
                Change Password
              </h3>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-300 mb-1">Current Password</label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="Current password"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-400 mb-1">New Password</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="New password"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-400 mb-1">Confirm Password</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="Confirm password"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 bg-gradient-electric text-navy-900 font-bold rounded-lg hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
                >
                  <Donut className="w-4 h-4 mr-2" />
                  Change Password
                </button>
              </form>
            </GlassCard>
          </div>
        </div>

        {/* Settings */}
        <GlassCard className="p-6">
          <h2 className="text-xl font-bold text-white mb-6">Settings</h2>
          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 rounded-lg border border-white/10 hover:bg-white/5 hover:text-white transition-colors">
              <div className="flex items-center gap-3">
                <Globe className="w-5 h-5 text-blue-400" />
                <div>
                  <div className="font-medium text-white">Language</div>
                  <div className="text-xs text-gray-400">Choose your preferred language</div>
                </div>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-white/10 bg-navy-800 text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="en">English</option>
                  <option value="es">Spanish</option>
                  <option value="fr">French</option>
                  <option value="de">German</option>
                  <option value="zh">Chinese</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-300">Language</span>
                <select className="w-auto px-3 py-2 rounded-lg border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none">
                  <option value="en">English</option>
                  <option value="es">Spanish</option>
                  <option value="fr">French</option>
                  <option value="de">German</option>
                  <option value="zh">Chinese</option>
                </select>
              </div>
            </div>
            <div className="flex items-center justify-between py-3 border-t border-white/5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center text-blue-400">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="font-medium text-white">Email Notifications</div>
                  <div className="text-xs text-gray-400">Receive updates about new content, interviews, and community activity</div>
                </div>
                <input type="checkbox" checked={emailNotifications} onChange={(e) => setEmailNotifications(e.target.checked)} className="w-4 h-4 rounded bg-blue-500/10 border-blue-500 focus:ring-blue-500 text-blue-400" />
              </div>
              <div className="flex items-center gap-2 py-1">
                <span className="text-xs font-medium text-white">Push Notifications</span>
                <input type="checkbox" checked={pushNotifications} className="w-4 h-4 rounded bg-white/10 border border-white/10 text-blue-400 focus:ring-blue-500" />
              </div>
            </div>
            </div>
          </GlassCard>
          </div>
  );
}

