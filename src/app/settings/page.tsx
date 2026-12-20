'use client';

import { useEffect, useState } from 'react';
import { Navigation, Topbar } from '@/components/Navigation';
import { GlassCard } from '@/components/GlassCard';
import { Save, User, Lock, Loader2, CheckCircle, AlertCircle } from 'lucide-react';

interface Feedback {
  type: 'success' | 'error';
  message: string;
}

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<Feedback | null>(null);
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback | null>(null);

  const [user, setUser] = useState({
    full_name: '',
    email: '',
    bio: '',
    company: '',
    job_title: '',
    location: '',
    linkedin_url: '',
    github_url: '',
    website_url: '',
  });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/user/profile');
        const json = await res.json();
        if (!cancelled && res.ok && json?.data) {
          const p = json.data;
          setUser({
            full_name: p.name || '',
            email: p.email || '',
            bio: p.bio || '',
            company: p.company || '',
            job_title: p.job_title || '',
            location: p.location || '',
            linkedin_url: p.linkedin_url || '',
            github_url: p.github_url || '',
            website_url: p.website_url || '',
          });
        }
      } catch (err) {
        console.error('Failed to load profile', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setProfileFeedback(null);
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || 'Failed to save profile');
      }
      setUser((prev) => ({ ...prev, full_name: json.data.name || prev.full_name }));
      setProfileFeedback({ type: 'success', message: 'Profile saved successfully.' });
    } catch (err: any) {
      setProfileFeedback({ type: 'error', message: err.message || 'Failed to save profile.' });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ type: 'error', message: 'New password and confirmation do not match.' });
      return;
    }
    setChangingPassword(true);
    try {
      const res = await fetch('/api/user/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || 'Failed to change password');
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({ type: 'success', message: 'Password changed successfully.' });
    } catch (err: any) {
      setPasswordFeedback({ type: 'error', message: err.message || 'Failed to change password.' });
    } finally {
      setChangingPassword(false);
    }
  };

  const inputClass = 'w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800 text-white focus:ring-2 focus:ring-blue-500 outline-none';

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <Navigation />
      <Topbar />
      <div className="lg:pl-64 pt-6 pb-12 px-6">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-white mb-1">Settings</h1>
            <p className="text-gray-400 text-sm">Manage your account settings and preferences.</p>
          </div>

          {/* Profile Section */}
          <GlassCard className="p-8 mb-8">
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-blue-400" />
              Profile Information
            </h2>

            {loading ? (
              <div className="flex items-center gap-2 text-gray-400 py-6">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading profile...
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label htmlFor="settings-name" className="block text-sm font-medium text-gray-300 mb-1">Full Name</label>
                    <input
                      id="settings-name"
                      type="text"
                      value={user.full_name}
                      onChange={(e) => setUser({ ...user, full_name: e.target.value })}
                      required
                      className={inputClass}
                      placeholder="John Doe"
                    />
                  </div>
                  <div>
                    <label htmlFor="settings-email" className="block text-sm font-medium text-gray-300 mb-1">Email</label>
                    <input
                      id="settings-email"
                      type="email"
                      value={user.email}
                      disabled
                      className="w-full px-4 py-3 rounded-xl border border-white/10 bg-navy-800/50 text-gray-300 outline-none cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label htmlFor="settings-company" className="block text-sm font-medium text-gray-300 mb-1">Company</label>
                    <input id="settings-company" type="text" value={user.company} onChange={(e) => setUser({ ...user, company: e.target.value })} className={inputClass} placeholder="e.g. NVIDIA" />
                  </div>
                  <div>
                    <label htmlFor="settings-job" className="block text-sm font-medium text-gray-300 mb-1">Job Title</label>
                    <input id="settings-job" type="text" value={user.job_title} onChange={(e) => setUser({ ...user, job_title: e.target.value })} className={inputClass} placeholder="e.g. DV Engineer" />
                  </div>
                  <div>
                    <label htmlFor="settings-location" className="block text-sm font-medium text-gray-300 mb-1">Location</label>
                    <input id="settings-location" type="text" value={user.location} onChange={(e) => setUser({ ...user, location: e.target.value })} className={inputClass} placeholder="e.g. Bengaluru, India" />
                  </div>
                  <div>
                    <label htmlFor="settings-linkedin" className="block text-sm font-medium text-gray-300 mb-1">LinkedIn URL</label>
                    <input id="settings-linkedin" type="url" value={user.linkedin_url} onChange={(e) => setUser({ ...user, linkedin_url: e.target.value })} className={inputClass} placeholder="https://linkedin.com/in/..." />
                  </div>
                </div>
                <div>
                  <label htmlFor="settings-bio" className="block text-sm font-medium text-gray-300 mb-1">Bio</label>
                  <textarea
                    id="settings-bio"
                    className={`${inputClass} resize-none`}
                    value={user.bio}
                    onChange={(e) => setUser({ ...user, bio: e.target.value })}
                    placeholder="Tell us about yourself and your VLSI experience..."
                    rows={3}
                  />
                </div>

                {profileFeedback && (
                  <div
                    role="status"
                    className={`flex items-center gap-2 p-3 rounded-lg text-sm border ${
                      profileFeedback.type === 'success'
                        ? 'bg-green-500/10 border-green-500/20 text-green-400'
                        : 'bg-red-500/10 border-red-500/20 text-red-400'
                    }`}
                  >
                    {profileFeedback.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                    {profileFeedback.message}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-lg hover:scale-[1.02] transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saving ? 'Saving...' : 'Save Profile'}
                </button>
              </form>
            )}
          </GlassCard>

          {/* Password Change */}
          <GlassCard className="p-8">
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <Lock className="w-5 h-5 text-blue-400" />
              Change Password
            </h2>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label htmlFor="current-password" className="block text-sm font-medium text-gray-300 mb-1">Current Password</label>
                <input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className={inputClass}
                  placeholder="Current password"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="new-password" className="block text-sm font-medium text-gray-300 mb-1">New Password</label>
                  <input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    className={inputClass}
                    placeholder="At least 6 characters"
                  />
                </div>
                <div>
                  <label htmlFor="confirm-password" className="block text-sm font-medium text-gray-300 mb-1">Confirm Password</label>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    className={inputClass}
                    placeholder="Repeat new password"
                  />
                </div>
              </div>

              {passwordFeedback && (
                <div
                  role="status"
                  className={`flex items-center gap-2 p-3 rounded-lg text-sm border ${
                    passwordFeedback.type === 'success'
                      ? 'bg-green-500/10 border-green-500/20 text-green-400'
                      : 'bg-red-500/10 border-red-500/20 text-red-400'
                  }`}
                >
                  {passwordFeedback.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                  {passwordFeedback.message}
                </div>
              )}

              <button
                type="submit"
                disabled={changingPassword}
                className="px-6 py-3 bg-gradient-electric text-navy-900 font-bold rounded-lg hover:scale-[1.02] transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {changingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                {changingPassword ? 'Updating...' : 'Change Password'}
              </button>
            </form>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
