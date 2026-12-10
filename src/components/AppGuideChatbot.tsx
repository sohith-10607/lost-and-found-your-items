import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  MessageCircleQuestion,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type { WorkspaceView } from './Header.tsx';
import {
  ASSISTANT_STARTER_PROMPTS,
  askAppAssistant,
  type AssistantContext,
  type AssistantMessage,
} from '../services/assistantService.ts';

interface AppGuideChatbotProps {
  context: AssistantContext;
  onNavigate: (view: WorkspaceView) => void;
  onLoadSampleScenario: () => void;
}

const WELCOME_MESSAGE: AssistantMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hi! I am your Detective App Guide. Ask me how this platform helps recover lost items faster, how AI matching and anti-fraud verification work, or what to try first.',
  engineUsed: 'local-guide',
};

export const AppGuideChatbot: React.FC<AppGuideChatbotProps> = ({
  context,
  onNavigate,
  onLoadSampleScenario,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [lastEngine, setLastEngine] = useState<'gemini-2.5-flash' | 'local-guide' | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      inputRef.current?.focus();
    }
  }, [isOpen, messages, isSending]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const sendQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || isSending) return;

    const userMessage: AssistantMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setInput('');
    setIsSending(true);

    try {
      const outcome = await askAppAssistant(trimmed, nextHistory, context);
      setLastEngine(outcome.engineUsed);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: outcome.reply,
          engineUsed: outcome.engineUsed,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void sendQuestion(input);
  };

  const handleReset = () => {
    setMessages([WELCOME_MESSAGE]);
    setLastEngine(null);
    setInput('');
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {isOpen && (
        <section
          role="dialog"
          aria-label="Lost and Found Detective AI Guide"
          className="flex h-[min(540px,calc(100vh-6rem))] w-[min(390px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600">
                <Bot className="h-4 w-4 text-white" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-bold truncate">
                  Detective AI Guide
                </h2>
                <p className="text-[11px] text-slate-300 truncate">
                  {lastEngine === 'gemini-2.5-flash'
                    ? 'Powered by Gemini 2.5 Flash'
                    : 'App walkthrough & utility assistant'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                title="Reset chat"
                aria-label="Reset conversation"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close guide"
                aria-label="Close AI guide"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto space-y-3 bg-slate-50 px-4 py-3.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-blue-700 text-white rounded-br-sm'
                      : 'border border-slate-200 bg-white text-slate-800 rounded-bl-sm shadow-2xs'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {isSending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-500">
                  <Sparkles className="h-3.5 w-3.5 animate-pulse text-blue-600" aria-hidden="true" />
                  <span>Thinking...</span>
                </div>
              </div>
            )}

            {messages.length === 1 && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Suggested questions
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ASSISTANT_STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendQuestion(prompt)}
                      className="rounded-full border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-left text-[11px] font-medium text-blue-800 hover:bg-blue-100 transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-white px-3.5 py-2 text-[11px]">
            <button
              type="button"
              onClick={() => {
                onLoadSampleScenario();
                setIsOpen(false);
              }}
              className="font-semibold text-blue-700 hover:text-blue-800 hover:underline cursor-pointer"
            >
              Try Sample Demo
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('intake');
                setIsOpen(false);
              }}
              className="font-semibold text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
            >
              Go to Report / Submit →
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-slate-200 bg-white px-3 py-2.5"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask how this app helps or works..."
              aria-label="Ask the AI guide a question"
              maxLength={400}
              disabled={isSending}
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close AI app guide' : 'Open AI app guide'}
        className="inline-flex items-center gap-2 rounded-full bg-blue-700 px-4 py-3 text-xs font-semibold text-white shadow-lg hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all cursor-pointer"
      >
        {isOpen ? (
          <>
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Close Guide</span>
          </>
        ) : (
          <>
            <MessageCircleQuestion className="h-4 w-4" aria-hidden="true" />
            <span>App Guide AI</span>
          </>
        )}
      </button>
    </div>
  );
};
