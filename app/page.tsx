"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IntentEngine, IntentOutcome, buildIntentEngine } from '@/lib/intentEngine';

function useSpeech() {
  const synthRef = useRef<SpeechSynthesis | null>(null);
  useEffect(() => { synthRef.current = typeof window !== 'undefined' ? window.speechSynthesis : null; }, []);
  const speak = (text: string) => {
    const synth = synthRef.current;
    if (!synth) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.0; utter.pitch = 1.0; utter.lang = navigator.language || 'en-US';
    synth.cancel();
    synth.speak(utter);
  };
  return { speak };
}

function useRecognizer(onResult: (text: string) => void) {
  const recRef = useRef<SpeechRecognition | null>(null);
  const [available, setAvailable] = useState<boolean>(false);
  const [listening, setListening] = useState<boolean>(false);

  useEffect(() => {
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) { setAvailable(false); return; }
    const rec: SpeechRecognition = new SR();
    rec.lang = navigator.language || 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev: SpeechRecognitionEvent) => {
      const text = ev.results?.[0]?.[0]?.transcript?.trim();
      if (text) onResult(text);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec; setAvailable(true);
  }, [onResult]);

  const start = () => { if (recRef.current && !listening) { setListening(true); try { recRef.current.start(); } catch { setListening(false); } } };
  const stop = () => { try { recRef.current?.stop(); } catch { /* noop */ } };

  return { available, listening, start, stop };
}

export default function Page() {
  const [engine, setEngine] = useState<IntentEngine | null>(null);
  const [input, setInput] = useState('');
  const [voiceReply, setVoiceReply] = useState(true);
  const [log, setLog] = useState<{ from: 'you'|'jarvis'; text: string }[]>([]);
  const { speak } = useSpeech();

  useEffect(() => { setEngine(buildIntentEngine()); }, []);

  const onRecognized = (text: string) => {
    setLog(l => [...l, { from: 'you', text }]);
    handleCommand(text);
  };

  const { available, listening, start, stop } = useRecognizer(onRecognized);

  const handleCommand = async (text: string) => {
    if (!engine) return;
    const res: IntentOutcome = await engine.handle(text);
    const reply = res.message;
    setLog(l => [...l, { from: 'jarvis', text: reply }]);
    if (voiceReply) speak(reply);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const text = input.trim();
    setLog(l => [...l, { from: 'you', text }]);
    setInput('');
    handleCommand(text);
  };

  return (
    <div className="container">
      <div className="card stack">
        <div className="header">
          <div>
            <div className="title">Jarvis</div>
            <div className="subtitle">Voice assistant for your phone</div>
          </div>
          <button className="micBtn" onClick={() => listening ? stop() : start()} disabled={!available}>
            {listening ? 'Stop' : 'Talk'}
          </button>
        </div>

        {!available && (
          <div className="logItem warn">Speech recognition not available in this browser. Use text input below.</div>
        )}

        <form onSubmit={submit} className="grid2">
          <div className="stack">
            <label className="label">Type a command</label>
            <input className="input" placeholder="e.g. call mom, send sms to John I'm running late"
              value={input} onChange={(e) => setInput(e.target.value)} />
          </div>
          <div className="stack">
            <label className="label">Controls</label>
            <div className="controls">
              <button type="submit" className="btn">Send</button>
              <button type="button" className="btn" onClick={() => setVoiceReply(v => !v)}>
                {voiceReply ? 'Mute voice' : 'Enable voice'}
              </button>
              <a className="btn" href="/" onClick={(e) => { e.preventDefault(); navigator.clipboard?.writeText(window.location.href); }}>
                Copy link
              </a>
            </div>
          </div>
        </form>

        <div className="stack">
          <div className="label">Conversation</div>
          <div className="log">
            {log.map((m, i) => (
              <div key={i} className="logItem">
                <div className="badge" style={{ display: 'inline-block', marginBottom: 6 }}>{m.from === 'you' ? 'You' : 'Jarvis'}</div>
                <div>{m.text}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="footer">Install as a PWA for quick access. Permissions: microphone for speech, notifications for reminders.</div>
      </div>
    </div>
  );
}
