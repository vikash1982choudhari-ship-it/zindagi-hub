import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CalendarPlus,
  Check,
  Copy,
  History,
  MessageSquarePlus,
  Mic,
  MicOff,
  Send,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AIMode,
  ChatMessage,
  ChatThread,
  Language,
  TaskCategory,
  TaskPriority,
} from '../types';
import { t } from '../data/translations';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface ZindagiAIProps {
  language: Language;
  initialMode?: AIMode;
  threads: ChatThread[];
  onSetThreads: React.Dispatch<React.SetStateAction<ChatThread[]>>;
  onAddTasksFromPlan: (
    items: Array<{ title: string; category: TaskCategory; priority: TaskPriority }>
  ) => void;
  onOpenDailyTasks?: () => void;
}

interface SpeechRecognitionResultEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionResultEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const STARTER_PROMPTS: Record<AIMode, { en: string[]; hi: string[] }> = {
  chat: {
    en: [
      'Give me 5 healthy Indian breakfast ideas under 15 minutes.',
      'Explain how UPI works in simple everyday language.',
    ],
    hi: [
      '15 मिनट में बनने वाले 5 पौष्टिक भारतीय नाश्ते बताएं।',
      'यूपीआई (UPI) कैसे काम करता है, सरल भाषा में समझाएं।',
    ],
  },
  writer: {
    en: [
      'Write a polite leave application email to my manager for tomorrow.',
      'Draft a warm birthday message for a close colleague.',
    ],
    hi: [
      'कल के अवकाश के लिए अपने मैनेजर को विनम्र ईमेल लिखें।',
      'एक सहकर्मी के जन्मदिन के लिए सुंदर शुभकामना संदेश लिखें।',
    ],
  },
  translator: {
    en: [
      'Translate to Hindi: "Thank you for your patience, we will share an update by evening."',
      'Translate to English: "मुझे कल सुबह 9 बजे स्टेशन पहुँचना है।"',
    ],
    hi: [
      'हिंदी में अनुवाद करें: "Could you please share the updated schedule?"',
      'अंग्रेज़ी में अनुवाद करें: "हमें अपनी समय प्रबंधन आदतों को बेहतर बनाना चाहिए।"',
    ],
  },
  study: {
    en: [
      'Explain photosynthesis step by step with 3 quick practice questions.',
      'Teach me compound interest with a simple ₹10,000 example.',
    ],
    hi: [
      'प्रकाश संश्लेषण (Photosynthesis) को सरल उदाहरण और 3 अभ्यास प्रश्नों के साथ समझाएं।',
      'चक्रवृद्धि ब्याज को ₹10,000 के सरल उदाहरण से समझाएं।',
    ],
  },
  planner: {
    en: [
      'Plan my day from 7 AM to 9 PM: 2h study, 45m workout, groceries, and project review.',
      'Organize a calm Sunday reset routine with cleaning, meal prep, and rest.',
    ],
    hi: [
      'सुबह 7 से रात 9 बजे का दिन प्लान करें: 2 घंटे पढ़ाई, 45 मिनट व्यायाम, किराना और काम की समीक्षा।',
      'रविवार के लिए एक शांत रूटीन बनाएं जिसमें सफाई, तैयारी और आराम शामिल हो।',
    ],
  },
};

export const ZindagiAI: React.FC<ZindagiAIProps> = ({
  language,
  initialMode = 'chat',
  threads,
  onSetThreads: setThreads,
  onAddTasksFromPlan,
  onOpenDailyTasks,
}) => {
  const copy = t(language).ai;
  const isOnline = useOnlineStatus();
  const [aiServerAvailable, setAiServerAvailable] = useState<boolean | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(() => threads[0]?.id ?? null);
  const [mode, setMode] = useState<AIMode>(initialMode);
  const [tone, setTone] = useState<'professional' | 'friendly' | 'concise'>('professional');
  const [targetLang, setTargetLang] = useState<'auto' | 'hi' | 'en'>('auto');
  const [input, setInput] = useState('');
  const [lastPrompt, setLastPrompt] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{ code: string; message: string } | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showThreadsDrawer, setShowThreadsDrawer] = useState(false);
  const [addingPlanMsgId, setAddingPlanMsgId] = useState<string | null>(null);
  const [addedPlanMsgIds, setAddedPlanMsgIds] = useState<Record<string, boolean>>({});

  const supportsTts = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatAbortRef = useRef<AbortController | null>(null);
  const planAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    fetch('/api/ai/status', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { available?: boolean } | null) => {
        if (active && data && typeof data.available === 'boolean') {
          setAiServerAvailable(data.available);
        }
      })
      .catch(() => {
        if (active) setAiServerAvailable(null);
      })
      .finally(() => {
        window.clearTimeout(timer);
      });
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isOnline]);

  const activeThread = threads.find((th) => th.id === activeThreadId) ?? null;

  useEffect(() => {
    if (activeThreadId && !threads.some((th) => th.id === activeThreadId)) {
      setActiveThreadId(threads[0]?.id ?? null);
    }
  }, [activeThreadId, threads]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, isStreaming]);

  useEffect(() => {
    return () => {
      chatAbortRef.current?.abort();
      planAbortRef.current?.abort();
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const createNewThread = (selectedMode: AIMode = mode) => {
    const newThread: ChatThread = {
      id: `th-${Date.now()}`,
      title: language === 'hi' ? 'नई बातचीत' : 'New Conversation',
      mode: selectedMode,
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    setThreads((prev) => [newThread, ...prev].slice(0, 30));
    setActiveThreadId(newThread.id);
    setErrorBanner(null);
    setShowThreadsDrawer(false);
    return newThread.id;
  };

  const handleDeleteThread = (id: string) => {
    setThreads((prev) => {
      const next = prev.filter((th) => th.id !== id);
      if (activeThreadId === id) {
        setActiveThreadId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleToggleVoiceInput = () => {
    setVoiceNotice('');
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNotice(copy.voiceUnsupported);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = true;
    rec.continuous = false;

    const baseText = input.trim();
    rec.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setInput(baseText ? `${baseText} ${transcript}` : transcript);
    };
    rec.onerror = () => {
      setIsListening(false);
      setVoiceNotice(
        language === 'hi'
          ? 'माइक्रोफ़ोन अनुमति नहीं मिली या आवाज़ स्पष्ट नहीं थी।'
          : 'Microphone access was denied or speech could not be captured.'
      );
    };
    rec.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = rec;
    setIsListening(true);
    try {
      rec.start();
    } catch {
      setIsListening(false);
      setVoiceNotice(copy.voiceUnsupported);
    }
  };

  const handleToggleSpeak = (msg: ChatMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingMsgId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = msg.text.replace(/[*_`#>-]/g, ' ').trim();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const hasDevanagari = /[\u0900-\u097F]/.test(cleanText);
    utterance.lang = hasDevanagari ? 'hi-IN' : 'en-IN';
    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const sendMessage = async (promptOverride?: string, isRetry = false) => {
    const textToSend = (promptOverride ?? input).trim();
    if (!textToSend || isStreaming) return;

    setLastPrompt(textToSend);
    setErrorBanner(null);
    setVoiceNotice('');

    if (textToSend.length > 2500) {
      setErrorBanner({
        code: 'BAD_REQUEST',
        message:
          language === 'hi'
            ? 'एक संदेश 2,500 अक्षरों से अधिक नहीं हो सकता। कृपया छोटा करें।'
            : 'Messages cannot exceed 2,500 characters. Please shorten your prompt.',
      });
      return;
    }

    if (!isOnline) {
      setErrorBanner({
        code: 'OFFLINE',
        message: copy.offlineNotice,
      });
      return;
    }

    let targetThreadId = activeThreadId;
    if (!targetThreadId || !threads.some((th) => th.id === targetThreadId)) {
      targetThreadId = createNewThread(mode);
    }

    const userMsg: ChatMessage = {
      id: `m-${Date.now()}-u`,
      role: 'user',
      text: textToSend,
      timestamp: new Date().toISOString(),
    };

    const assistantMsgId = `m-${Date.now()}-a`;
    const placeholderAssistant: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      text: '',
      timestamp: new Date().toISOString(),
    };

    const existingMessages = threads.find((th) => th.id === targetThreadId)?.messages ?? [];
    const lastExisting = existingMessages[existingMessages.length - 1];
    const skipDuplicateUser = isRetry && lastExisting?.role === 'user' && lastExisting.text === textToSend;

    const payloadMessages = (skipDuplicateUser ? existingMessages : [...existingMessages, userMsg]).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setThreads((prev) =>
      prev.map((th) => {
        if (th.id !== targetThreadId) return th;
        const nextTitle = th.messages.length === 0 ? textToSend.slice(0, 42) : th.title;
        return {
          ...th,
          title: nextTitle,
          mode,
          updatedAt: new Date().toISOString(),
          messages: skipDuplicateUser
            ? [...th.messages, placeholderAssistant]
            : [...th.messages, userMsg, placeholderAssistant],
        };
      })
    );

    if (!promptOverride && !isRetry) setInput('');
    setIsStreaming(true);

    chatAbortRef.current?.abort();
    const controller = new AbortController();
    chatAbortRef.current = controller;
    let timedOut = false;
    let streamTimer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 20000);
    const resetStreamTimer = () => {
      window.clearTimeout(streamTimer);
      streamTimer = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 20000);
    };

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ZindagiHub',
        },
        signal: controller.signal,
        body: JSON.stringify({
          messages: payloadMessages,
          mode,
          language,
          tone,
          targetLang,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!response.ok && !contentType.includes('text/event-stream')) {
        const rawErrText = await response.text();
        let errData: { code?: string; message?: string; messageHi?: string } = {};
        try {
          errData = JSON.parse(rawErrText) as typeof errData;
        } catch {
          // non-JSON response (e.g., proxy HTML)
        }
        const fallbackMsg =
          language === 'hi'
            ? 'अभी Zindagi AI से संपर्क नहीं हो पा रहा है। कृपया कुछ सेकंड बाद पुनः प्रयास करें।'
            : 'Unable to reach Zindagi AI right now. Please try again in a few seconds.';
        const msg = language === 'hi' ? errData.messageHi || errData.message : errData.message;
        setErrorBanner({
          code: errData.code || 'UPSTREAM_ERROR',
          message: msg || fallbackMsg,
        });
        setThreads((prev) =>
          prev.map((th) =>
            th.id === targetThreadId
              ? { ...th, messages: th.messages.filter((m) => m.id !== assistantMsgId) }
              : th
          )
        );
        setIsStreaming(false);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('No readable response stream.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let sawErrorEvent = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        resetStreamTimer();
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const jsonStr = trimmed.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const event = JSON.parse(jsonStr) as {
              type: string;
              text?: string;
              code?: string;
              message?: string;
              messageHi?: string;
            };
            if (event.type === 'chunk' && event.text) {
              accumulated += event.text;
              setThreads((prev) =>
                prev.map((th) =>
                  th.id === targetThreadId
                    ? {
                        ...th,
                        messages: th.messages.map((m) =>
                          m.id === assistantMsgId ? { ...m, text: accumulated } : m
                        ),
                      }
                    : th
                )
              );
            } else if (event.type === 'error') {
              sawErrorEvent = true;
              const displayErr =
                language === 'hi' ? event.messageHi || event.message : event.message;
              setErrorBanner({
                code: event.code || 'UPSTREAM_ERROR',
                message: displayErr || 'Unable to generate response.',
              });
              if (!accumulated) {
                setThreads((prev) =>
                  prev.map((th) =>
                    th.id === targetThreadId
                      ? { ...th, messages: th.messages.filter((m) => m.id !== assistantMsgId) }
                      : th
                  )
                );
              }
            }
          } catch {
            // ignore partial JSON frames
          }
        }
      }

      if (!accumulated && !sawErrorEvent) {
        setErrorBanner({
          code: 'EMPTY_STREAM',
          message:
            language === 'hi'
              ? 'AI से कोई उत्तर प्राप्त नहीं हुआ। कृपया पुनः प्रयास करें।'
              : 'No response arrived from Zindagi AI. Please tap Try Again.',
        });
        setThreads((prev) =>
          prev.map((th) =>
            th.id === targetThreadId
              ? { ...th, messages: th.messages.filter((m) => m.id !== assistantMsgId) }
              : th
          )
        );
      }
    } catch {
      setErrorBanner({
        code: timedOut ? 'TIMEOUT_ERROR' : 'NETWORK_ERROR',
        message: timedOut
          ? language === 'hi'
            ? 'AI उत्तर आने में अधिक समय लगा। कृपया पुनः प्रयास करें।'
            : 'Zindagi AI request timed out. Please tap Try Again.'
          : language === 'hi'
            ? 'नेटवर्क त्रुटि: कृपया अपना इंटरनेट कनेक्शन जांचें और फिर प्रयास करें।'
            : 'Network error: Please check your connection and try again.',
      });
      setThreads((prev) =>
        prev.map((th) =>
          th.id === targetThreadId
            ? {
                ...th,
                messages: th.messages.filter(
                  (m) => m.id !== assistantMsgId || m.text.trim().length > 0
                ),
              }
            : th
        )
      );
    } finally {
      window.clearTimeout(streamTimer);
      if (chatAbortRef.current === controller) {
        chatAbortRef.current = null;
      }
      setIsStreaming(false);
    }
  };

  const handleSendPlanToDaily = async (msg: ChatMessage) => {
    if (!msg.text.trim() || addingPlanMsgId) return;
    setAddingPlanMsgId(msg.id);
    planAbortRef.current?.abort();
    const controller = new AbortController();
    planAbortRef.current = controller;
    let timedOut = false;
    const timer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 15000);
    try {
      const res = await fetch('/api/ai/plan-tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ZindagiHub',
        },
        signal: controller.signal,
        body: JSON.stringify({ planText: msg.text, language }),
      });
      if (!res.ok) {
        const rawErr = await res.text();
        let errData: { code?: string; message?: string; messageHi?: string } = {};
        try {
          errData = JSON.parse(rawErr) as typeof errData;
        } catch {
          // non-JSON response
        }
        setErrorBanner({
          code: errData.code || 'UPSTREAM_ERROR',
          message:
            (language === 'hi' ? errData.messageHi || errData.message : errData.message) ||
            (language === 'hi' ? 'कार्य निकालने में त्रुटि हुई।' : 'Could not extract tasks.'),
        });
        return;
      }
      const data = (await res.json()) as {
        tasks?: Array<{ title: string; category: TaskCategory; priority: TaskPriority }>;
      };
      if (data.tasks && data.tasks.length > 0) {
        onAddTasksFromPlan(data.tasks);
        setAddedPlanMsgIds((prev) => ({ ...prev, [msg.id]: true }));
      } else {
        setErrorBanner({
          code: 'EMPTY_TASKS',
          message:
            language === 'hi'
              ? 'इस उत्तर से कार्य नहीं बन सके। कृपया प्लान दोबारा बनाएं।'
              : 'No actionable tasks were found in that plan. Try asking for a step-by-step schedule.',
        });
      }
    } catch {
      setErrorBanner({
        code: timedOut ? 'TIMEOUT_ERROR' : 'NETWORK_ERROR',
        message: timedOut
          ? language === 'hi'
            ? 'कार्य बनाने में समय समाप्त हुआ। कृपया पुनः प्रयास करें।'
            : 'Task extraction timed out. Please try again.'
          : language === 'hi'
            ? 'कार्य जोड़ने में त्रुटि हुई।'
            : 'Failed to extract tasks from plan.',
      });
    } finally {
      window.clearTimeout(timer);
      if (planAbortRef.current === controller) {
        planAbortRef.current = null;
      }
      setAddingPlanMsgId(null);
    }
  };

  const modes: AIMode[] = ['chat', 'writer', 'translator', 'study', 'planner'];

  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[260px_1fr] lg:items-start">
      {/* Threads Sidebar (Desktop) & Drawer (Mobile) */}
      <aside
        className={`${
          showThreadsDrawer ? 'block' : 'hidden'
        } rounded-2xl border border-white/[0.08] bg-[#0D1426] p-4 lg:block`}
      >
        <button
          type="button"
          onClick={() => createNewThread(mode)}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
        >
          <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          <span>{copy.newChat}</span>
        </button>

        <div className="mt-5">
          <p className="text-xs font-medium text-slate-400 mb-2.5">{copy.history}</p>
          {threads.length === 0 ? (
            <p className="text-xs text-slate-500 leading-relaxed">{copy.noThreads}</p>
          ) : (
            <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
              {threads.map((th) => {
                const isActive = th.id === activeThread?.id;
                return (
                  <div
                    key={th.id}
                    className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 transition-colors ${
                      isActive
                        ? 'bg-indigo-600/20 text-white border border-indigo-400/30'
                        : 'text-slate-300 hover:bg-white/[0.04] border border-transparent'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveThreadId(th.id);
                        setMode(th.mode);
                        setShowThreadsDrawer(false);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-medium">{th.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {copy.modes[th.mode]} · {th.messages.length}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteThread(th.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-500/15 hover:text-rose-300 transition-colors"
                      aria-label={copy.clearChat}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Main AI Workspace */}
      <div className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#0D1426] overflow-hidden min-h-[68dvh]">
        {/* Mode Toolbar */}
        <div className="border-b border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                <Bot className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold text-white">{copy.title}</h1>
                <p className="truncate text-xs text-slate-400">{copy.subtitle}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowThreadsDrawer((v) => !v)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-200 hover:bg-white/[0.08] lg:hidden whitespace-nowrap"
            >
              <History className="h-4 w-4 text-indigo-300" aria-hidden="true" />
              <span>{copy.history}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {modes.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === m
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.09] hover:text-white'
                }`}
              >
                {copy.modes[m]}
              </button>
            ))}

            {mode === 'writer' && (
              <div className="ml-auto flex items-center gap-2">
                <label htmlFor="ai-tone" className="text-xs text-slate-400">
                  {copy.toneLabel}:
                </label>
                <select
                  id="ai-tone"
                  value={tone}
                  onChange={(e) => setTone(e.target.value as typeof tone)}
                  className="min-h-[36px] rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white focus:border-indigo-400 focus:outline-none"
                >
                  <option value="professional">{copy.tones.professional}</option>
                  <option value="friendly">{copy.tones.friendly}</option>
                  <option value="concise">{copy.tones.concise}</option>
                </select>
              </div>
            )}

            {mode === 'translator' && (
              <div className="ml-auto flex items-center gap-2">
                <label htmlFor="ai-target-lang" className="text-xs text-slate-400">
                  {copy.targetLangLabel}:
                </label>
                <select
                  id="ai-target-lang"
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value as typeof targetLang)}
                  className="min-h-[36px] rounded-lg border border-white/10 bg-[#070B14] px-2.5 text-xs text-white focus:border-indigo-400 focus:outline-none"
                >
                  <option value="auto">{copy.targetLangs.auto}</option>
                  <option value="hi">{copy.targetLangs.hi}</option>
                  <option value="en">{copy.targetLangs.en}</option>
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Offline / Missing Key / Quota Error Banners */}
        {!isOnline && (
          <div
            role="status"
            className="mx-4 mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs text-amber-100"
          >
            {copy.offlineNotice}
          </div>
        )}

        {aiServerAvailable === false && isOnline && !errorBanner && (
          <div
            role="status"
            className="mx-4 mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs text-amber-100"
          >
            {language === 'hi'
              ? 'सर्वर पर AI सेवा अभी कॉन्फ़िगर न होने के कारण Zindagi AI अस्थायी रूप से अनुपलब्ध है।'
              : 'Zindagi AI is temporarily unavailable because the server AI service is not configured yet.'}
          </div>
        )}

        {errorBanner && (
          <div
            role="alert"
            className="mx-4 mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100"
          >
            <div className="flex flex-wrap items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-1.5">
                {(errorBanner.code === 'QUOTA_EXHAUSTED' || errorBanner.code === 'RATE_LIMITED') && (
                  <p className="font-semibold text-amber-200">
                    {errorBanner.code === 'RATE_LIMITED'
                      ? copy.rateLimitBannerTitle
                      : copy.quotaBannerTitle}
                  </p>
                )}
                <p className="text-xs sm:text-sm text-amber-100/90 leading-relaxed">
                  {errorBanner.message}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {lastPrompt && !isStreaming && (
                  <button
                    type="button"
                    onClick={() => sendMessage(lastPrompt, true)}
                    className="rounded-lg bg-amber-500/25 border border-amber-400/40 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/35"
                  >
                    {copy.quotaRetry}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="rounded-lg border border-amber-400/30 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-400/15"
                >
                  {t(language).common.close}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {!activeThread || activeThread.messages.length === 0 ? (
            <div className="mx-auto max-w-xl py-8 text-center space-y-5">
              <p className="text-sm font-medium text-slate-300">{copy.starterTitle}</p>
              <div className="grid grid-cols-1 gap-2.5 text-left">
                {STARTER_PROMPTS[mode][language].map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="rounded-xl border border-white/10 bg-[#070B14]/70 p-3.5 text-sm text-slate-200 transition-colors hover:border-indigo-400/40 hover:bg-indigo-500/10"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            activeThread.messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'bg-indigo-600 text-white'
                        : 'border border-white/[0.08] bg-[#131C33] text-slate-100'
                    }`}
                  >
                    {msg.text || (isStreaming ? copy.thinking : '')}
                  </div>

                  {!isUser && msg.text && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {supportsTts && (
                        <button
                          type="button"
                          onClick={() => handleToggleSpeak(msg)}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-400 hover:bg-white/[0.06] hover:text-white transition-colors"
                        >
                          {speakingMsgId === msg.id ? (
                            <VolumeX className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{speakingMsgId === msg.id ? copy.stopReading : copy.readAloud}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-400 hover:bg-white/[0.06] hover:text-white transition-colors"
                      >
                        {copiedId === msg.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedId === msg.id ? copy.copied : copy.copy}</span>
                      </button>

                      {mode === 'planner' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={addingPlanMsgId === msg.id || addedPlanMsgIds[msg.id]}
                            onClick={() => handleSendPlanToDaily(msg)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-indigo-400/25 bg-indigo-500/10 px-2.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/20 disabled:opacity-60 transition-colors"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {addedPlanMsgIds[msg.id]
                                ? copy.planAdded
                                : addingPlanMsgId === msg.id
                                  ? copy.sendingPlan
                                  : copy.sendToDaily}
                            </span>
                          </button>
                          {addedPlanMsgIds[msg.id] && onOpenDailyTasks && (
                            <button
                              type="button"
                              onClick={onOpenDailyTasks}
                              className="inline-flex min-h-[34px] items-center rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                            >
                              {copy.openDaily} →
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Composer */}
        <div className="border-t border-white/[0.08] bg-[#0A1020] p-3 sm:p-4">
          {voiceNotice && (
            <p className="mb-2 text-xs text-amber-300" role="status">
              {voiceNotice}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-end gap-2"
          >
            <button
              type="button"
              onClick={handleToggleVoiceInput}
              className={`inline-flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border transition-colors ${
                isListening
                  ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                  : 'border-white/10 bg-[#0D1426] text-slate-300 hover:bg-white/[0.08] hover:text-white'
              }`}
              aria-label={isListening ? copy.voiceStop : copy.voiceStart}
              title={isListening ? copy.voiceStop : copy.voiceStart}
            >
              {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>

            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={copy.placeholder}
              className="min-h-[46px] min-w-0 max-h-32 flex-1 resize-none rounded-xl border border-white/10 bg-[#0D1426] px-3.5 sm:px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
            />

            <button
              type="submit"
              disabled={!input.trim() || isStreaming}
              className="inline-flex h-[46px] shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-45 whitespace-nowrap"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{copy.send}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
