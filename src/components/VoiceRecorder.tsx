'use client';

import { useState, useRef, useCallback } from 'react';
import { Mic, MicOff, Square, Play, RefreshCw, Volume2, VolumeX } from 'lucide-react';

const MAX_DURATION = 5 * 60 * 1000; // 5 minutes

export function VoiceRecorder({ onSubmit }: { onSubmit: (audioUrl: string) => void }) {
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        stream.getTracks().forEach((t) => t.stop());
      };

      recorder.start();
      setIsRecording(true);
      startTimeRef.current = Date.now();

      timerRef.current = setInterval(() => {
        const elapsed = Date.now() - (startTimeRef.current || 0);
        setDuration(elapsed);
        if (elapsed >= MAX_DURATION) {
          stopRecording();
        }
      }, 100);
    } catch (err: any) {
      setError(err.message || 'Microphone access denied');
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  }, [isRecording]);

  const handlePlay = useCallback(() => {
    if (!audioUrl) return;
    setIsPlaying(true);
    audioRef.current = new Audio(audioUrl);
    audioRef.current.play();
    audioRef.current.onended = () => setIsPlaying(false);
  }, [audioUrl]);

  const handleSubmit = useCallback(async () => {
    if (!audioUrl) return;
    setUploading(true);
    try {
      const response = await fetch(audioUrl);
      const blob = await response.blob();
      const formData = new FormData();
      formData.append('audio', blob, 'answer.webm');
      formData.append('question_id', ''); // Will be set by parent

      const res = await fetch('/api/voice-upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.audioUrl) {
        onSubmit(data.audioUrl);
      } else {
        throw new Error(data.error || 'Upload failed');
      }
    } catch (err: any) {
      setError(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  }, [audioUrl, onSubmit]);

  const minutes = Math.floor(duration / 60000);
  const seconds = Math.floor((duration % 60000) / 1000);

  return (
    <div className="bg-navy-800/50 border border-white/10 rounded-xl p-6">
      <div className="flex items-center justify-between mb-4">
        <span className="font-medium text-gray-200">Voice Answer (max 5:00)</span>
        <span className="text-xs font-mono text-blue-400">{`${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`}</span>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      <div className="flex items-center gap-4">
        {!isRecording && !audioUrl ? (
          <button
            onClick={startRecording}
            className="flex items-center gap-2 px-6 py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl font-medium transition-all"
          >
            <Mic className="w-5 h-5" /> Record Answer
          </button>
        ) : isRecording ? (
          <button
            onClick={stopRecording}
            className="flex items-center gap-2 px-6 py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl font-medium transition-all animate-pulse"
          >
            <Square className="w-5 h-5 animate-pulse" /> Stop Recording
          </button>
        ) : (
          <>
            <button
              onClick={handlePlay}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                isPlaying ? 'bg-blue-500/20 text-blue-400' : 'bg-white/10 text-gray-300 hover:bg-white/20'
              }`}
            >
              {isPlaying ? <Volume2 className="w-4 h-4 animate-pulse" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              onClick={handleSubmit}
              disabled={uploading}
              className="px-6 py-3 bg-gradient-electric text-navy-900 font-semibold rounded-xl hover:scale-[1.02] transition-all disabled:opacity-50"
            >
              {uploading ? 'Uploading...' : <><RefreshCw className="w-4 h-4 mr-2" /> Submit</>}
            </button>
            <span className="text-xs text-gray-500">Max 5:00</span>
          </>
        )}
      </div>
    </div>
  );
}

