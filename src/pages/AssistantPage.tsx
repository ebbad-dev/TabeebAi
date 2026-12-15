import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Mic,
  PhoneCall,
  Send,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { api, ApiError } from '../lib/api';
import { formatTime12h } from '../shared/clinic';
import type {
  AlternativeSlotDTO,
  AppointmentDTO,
  ChatMessageDTO,
  PendingActionDTO,
  UserDTO,
} from '../shared/types';
import type { AppRoute } from '../components/AppShell';
import {
  AlternativeSlotList,
  ConfirmationCard,
  SuccessNotice,
} from '../components/ConfirmationCard';
import { StatusBadge } from '../components/StatusBadge';

interface AssistantPageProps {
  user: UserDTO;
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
  onNavigate: (route: AppRoute) => void;
}

const SUGGESTED_PROMPTS = [
  'Book an appointment',
  'Find a doctor',
  'Reschedule my appointment',
  'View my appointments',
];

function formatMessageTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'Asia/Karachi',
    });
  } catch {
    return '';
  }
}

function deriveCheckingNotice(text: string): string {
  const q = text.toLowerCase();
  const docMatch = q.includes('nadia')
    ? 'Dr. Nadia'
    : q.includes('kashif') || q.includes('dentist')
      ? 'Dr. Kashif'
      : q.includes('amna') || q.includes('paed') || q.includes('child')
        ? 'Dr. Amna'
        : 'clinic';

  const dateMatch = q.includes('friday')
    ? ' on Friday, 18 December'
    : q.includes('saturday')
      ? ' on Saturday, 19 December'
      : q.includes('tomorrow') || q.includes('kal')
        ? ' on Wednesday, 16 December'
        : q.includes('day after') || q.includes('parson')
          ? ' on Thursday, 17 December'
          : '';

  return `Checking ${docMatch} availability${dateMatch}...`;
}

export const AssistantPage: React.FC<AssistantPageProps> = ({
  user,
  initialPrompt,
  onClearInitialPrompt,
  onNavigate,
}) => {
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [activePending, setActivePending] = useState<PendingActionDTO | null>(null);
  const [confirmedSuccess, setConfirmedSuccess] = useState<{
    appointment: AppointmentDTO;
    message: string;
  } | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [progressLabel, setProgressLabel] = useState('Checking clinic availability...');
  const [actionBusy, setActionBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [voiceConfigured, setVoiceConfigured] = useState<boolean | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const initialSentRef = useRef(false);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    setErrorBanner(null);
    try {
      const [hist, voice] = await Promise.all([
        api.getChatHistory(),
        api.getVoiceConfig().catch(() => ({ configured: false })),
      ]);
      setMessages(hist.messages);
      setActivePending(hist.activePendingAction);
      setVoiceConfigured(voice.configured);
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : 'Unable to load conversation history.',
      );
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, confirmedSuccess]);

  const sendMessageText = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || sending) return;

      setSending(true);
      setErrorBanner(null);
      setConfirmedSuccess(null);
      setProgressLabel(deriveCheckingNotice(text));

      const optimisticUserMsg: ChatMessageDTO = {
        id: `temp-${Date.now()}`,
        conversationId: 'pending',
        role: 'user',
        content: text,
        statusTag: null,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUserMsg]);
      setInputValue('');

      try {
        const res = await api.sendChatMessage(text);
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== optimisticUserMsg.id),
          res.userMessage,
          res.assistantMessage,
        ]);
        setActivePending(res.pendingAction);
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== optimisticUserMsg.id));
        setInputValue(text);
        setErrorBanner(
          err instanceof ApiError
            ? err.message
            : 'Unable to reach Tabib AI right now. Your appointments remain unchanged.',
        );
      } finally {
        setSending(false);
      }
    },
    [sending],
  );

  useEffect(() => {
    if (!loadingHistory && initialPrompt && !initialSentRef.current) {
      initialSentRef.current = true;
      const prompt = initialPrompt;
      onClearInitialPrompt?.();
      sendMessageText(prompt);
    }
  }, [loadingHistory, initialPrompt, onClearInitialPrompt, sendMessageText]);

  const handleConfirmPending = async (actionId: string) => {
    if (actionBusy) return;
    setActionBusy(true);
    setErrorBanner(null);
    try {
      const res = await api.confirmPendingAction(actionId);
      setActivePending(null);
      setConfirmedSuccess({
        appointment: res.appointment,
        message: res.message,
      });
      await loadHistory();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SLOT_CONFLICT') {
        const payload = err.data as { alternatives?: AlternativeSlotDTO[] } | undefined;
        setActivePending(null);
        setErrorBanner(err.message);
        if (payload?.alternatives && payload.alternatives.length > 0) {
          setMessages((prev) => [
            ...prev,
            {
              id: `conflict-${Date.now()}`,
              conversationId: 'local',
              role: 'assistant',
              content: err.message,
              statusTag: 'slot_unavailable',
              alternatives: payload.alternatives,
              createdAt: new Date().toISOString(),
            },
          ]);
        }
      } else {
        setErrorBanner(
          err instanceof ApiError ? err.message : 'Unable to confirm appointment change.',
        );
        await loadHistory();
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleRejectPending = async (actionId: string) => {
    if (actionBusy) return;
    setActionBusy(true);
    setErrorBanner(null);
    try {
      await api.cancelPendingAction(actionId);
      setActivePending(null);
      await loadHistory();
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : 'Unable to cancel proposal.',
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleSelectAlternative = async (slot: AlternativeSlotDTO) => {
    if (actionBusy || sending) return;
    await sendMessageText(
      `Select ${slot.fullDate} at ${formatTime12h(slot.timeHHMM)}`,
    );
  };

  const firstName = user.fullName.split(' ')[0];

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Chat Sub-Header */}
      <header className="border-b border-[#DCE5F0] bg-white/95">
        <div className="max-w-4xl mx-auto px-4 py-3.5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#2FA5FF] text-white shadow-xs">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base font-bold text-[#0B0F17]">
                  Tabib AI Assistant
                </h1>
                <StatusBadge label="Online" tone="success" />
              </div>
              <p className="text-xs text-[#4E5D73]">
                Real-time ShifaCare scheduling assistant
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setVoiceModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5F0] bg-[#F4F7FB] px-3.5 py-2 text-xs font-semibold text-[#0B0F17] hover:border-[#2FA5FF] hover:bg-[#E0F2FE]/50 transition-colors whitespace-nowrap shrink-0"
          >
            <Mic className="h-4 w-4 text-[#2FA5FF]" aria-hidden="true" />
            <span className="hidden sm:inline">Voice mode</span>
          </button>
        </div>
      </header>

      {/* Conversation Stream */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-6 sm:px-8 flex flex-col gap-6 pb-36 lg:pb-8">
        {/* Suggested Prompts */}
        <div className="flex flex-wrap items-center gap-2" aria-label="Suggested prompts">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={sending}
              onClick={() => sendMessageText(prompt)}
              className="rounded-full border border-[#DCE5F0] bg-white px-4 py-1.5 text-xs font-semibold text-[#0B0F17] hover:border-[#2FA5FF] hover:bg-[#E0F2FE]/45 transition-colors disabled:opacity-60 whitespace-nowrap shadow-xs"
            >
              {prompt}
            </button>
          ))}
        </div>

        {errorBanner && (
          <div
            role="alert"
            className="rounded-2xl border border-[#DC2626]/30 bg-[#FFEDEA] p-4 flex items-start gap-3 text-sm text-[#7F1D1D]"
          >
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1">
              <p>{errorBanner}</p>
            </div>
          </div>
        )}

        {/* Default Welcome Message */}
        <div className="flex items-start gap-3 max-w-2xl">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#2FA5FF] text-white mt-0.5 shadow-xs"
            aria-hidden="true"
          >
            <Bot className="h-4 w-4" />
          </div>
          <div className="flex flex-col gap-1">
            <div className="care-card rounded-2xl rounded-tl-sm px-4 py-3">
              <p className="text-sm text-[#0B0F17] leading-relaxed">
                Hello {firstName}! I&apos;m your Tabib AI assistant. I can help you book appointments, find doctors, reschedule visits and check availability. How may I help you today?
              </p>
            </div>
          </div>
        </div>

        {loadingHistory ? (
          <div className="text-sm text-[#4E5D73] px-12">Loading conversation history...</div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-start justify-end gap-3 self-end max-w-xl"
                >
                  <div className="flex flex-col items-end gap-1">
                    <div className="rounded-2xl rounded-tr-sm bg-[#0B0F17] px-4 py-3 text-white shadow-sm">
                      <p className="text-sm leading-relaxed whitespace-pre-line">{msg.content}</p>
                    </div>
                    <span className="text-[11px] text-[#4E5D73] tabular-nums">
                      {formatMessageTime(msg.createdAt)}
                    </span>
                  </div>
                </motion.div>
              );
            }

            const isEmergency = msg.statusTag === 'emergency';
            const showPendingCard =
              msg.pendingAction &&
              activePending &&
              msg.pendingAction.id === activePending.id &&
              activePending.status === 'PENDING';
            const showExpiredCard =
              msg.pendingAction &&
              msg.pendingAction.status === 'EXPIRED' &&
              (!activePending || activePending.id !== msg.pendingAction.id);
            const showAlternatives =
              msg.statusTag === 'slot_unavailable' &&
              msg.alternatives &&
              msg.alternatives.length > 0;

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className="flex items-start gap-3 max-w-2xl"
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl mt-0.5 shadow-xs ${
                    isEmergency
                      ? 'bg-[#DC2626] text-white'
                      : 'bg-[#2FA5FF] text-white'
                  }`}
                  aria-hidden="true"
                >
                  {isEmergency ? <PhoneCall className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </div>

                <div className="flex flex-col gap-3 w-full">
                  <div
                    className={`rounded-2xl rounded-tl-sm border px-4 py-3 shadow-xs ${
                      isEmergency
                        ? 'border-[#DC2626] bg-[#FFEDEA] text-[#7F1D1D]'
                        : 'border-[#DCE5F0] bg-white text-[#0B0F17]'
                    }`}
                  >
                    <p className="text-sm leading-relaxed whitespace-pre-line">
                      {msg.content}
                    </p>
                  </div>

                  {showPendingCard && activePending && (
                    <ConfirmationCard
                      pendingAction={activePending}
                      busy={actionBusy}
                      onConfirm={handleConfirmPending}
                      onReject={handleRejectPending}
                    />
                  )}

                  {showExpiredCard && msg.pendingAction && (
                    <ConfirmationCard
                      pendingAction={msg.pendingAction}
                      busy={false}
                      onConfirm={handleConfirmPending}
                      onReject={handleRejectPending}
                    />
                  )}

                  {showAlternatives && msg.alternatives && (
                    <AlternativeSlotList
                      alternatives={msg.alternatives}
                      busy={sending || actionBusy}
                      onSelect={handleSelectAlternative}
                    />
                  )}

                  <span className="text-[11px] text-[#4E5D73] tabular-nums">
                    {formatMessageTime(msg.createdAt)}
                  </span>
                </div>
              </motion.div>
            );
          })
        )}

        {/* Live Checking Progress Indicator */}
        {sending && (
          <div className="flex items-start gap-3 max-w-2xl" role="status" aria-live="polite">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#2FA5FF] text-white"
              aria-hidden="true"
            >
              <Bot className="h-4 w-4" />
            </div>
            <div className="inline-flex w-fit items-center gap-3 rounded-full border border-[#DCE5F0] bg-white px-4 py-2.5 shadow-xs">
              <span className="flex items-center gap-1" aria-hidden="true">
                <span className="h-2 w-2 rounded-full bg-[#2FA5FF] tabib-dot-1" />
                <span className="h-2 w-2 rounded-full bg-[#2FA5FF] tabib-dot-2" />
                <span className="h-2 w-2 rounded-full bg-[#0B0F17] tabib-dot-3" />
              </span>
              <span className="text-xs font-semibold text-[#4E5D73]">{progressLabel}</span>
            </div>
          </div>
        )}

        {/* Confirmation Success Card */}
        {confirmedSuccess && (
          <div className="max-w-2xl pl-12">
            <SuccessNotice
              appointment={confirmedSuccess.appointment}
              message={confirmedSuccess.message}
              onViewAppointments={() => onNavigate('/app/appointments')}
            />
          </div>
        )}

        <div ref={bottomRef} />
      </main>

      {/* Sticky Chat Input Composer */}
      <footer className="sticky bottom-14 lg:bottom-0 border-t border-[#DCE5F0] bg-white px-4 py-3.5 sm:px-8">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessageText(inputValue);
          }}
          className="max-w-4xl mx-auto flex items-center gap-3"
        >
          <button
            type="button"
            onClick={() => setVoiceModalOpen(true)}
            aria-label="Open voice assistant status"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#DCE5F0] bg-[#F4F7FB] text-[#2FA5FF] hover:bg-[#E0F2FE] transition-colors"
          >
            <Mic className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="flex-1">
            <label htmlFor="chat-composer-input" className="sr-only">
              Message Tabib AI Assistant
            </label>
            <input
              id="chat-composer-input"
              type="text"
              value={inputValue}
              disabled={sending}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask Tabib AI to book, reschedule, or check doctor hours..."
              className="w-full rounded-full border border-[#DCE5F0] bg-[#F4F7FB] px-5 py-3 text-sm text-[#0B0F17] placeholder:text-[#7B889C] focus:border-[#2FA5FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2FA5FF]/20 disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={sending || !inputValue.trim()}
            aria-label="Send message"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0B0F17] text-white shadow-sm hover:bg-[#1E293B] disabled:opacity-50 transition-colors"
          >
            <Send className="h-4 w-4 text-[#2FA5FF]" aria-hidden="true" />
          </button>
        </form>
      </footer>

      {/* Optional Retell Voice Assistant Modal */}
      {voiceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F17]/55 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="voice-modal-title"
            className="w-full max-w-md rounded-[24px] border border-[#DCE5F0] bg-white p-8 shadow-xl text-center flex flex-col items-center gap-5"
          >
            <div className="w-full flex items-center justify-between">
              <span className="font-display text-base font-bold text-[#0B0F17]">
                Tabib AI Voice
              </span>
              <button
                type="button"
                aria-label="Close voice panel"
                onClick={() => setVoiceModalOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#4E5D73] hover:bg-[#F4F7FB]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-[#E0F2FE]">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#2FA5FF] text-white shadow-sm">
                <Mic className="h-7 w-7" aria-hidden="true" />
              </div>
            </div>

            {voiceConfigured ? (
              <>
                <div>
                  <h2
                    id="voice-modal-title"
                    className="font-display text-xl font-bold text-[#0B0F17] mb-1"
                  >
                    Retell AI Voice Ready
                  </h2>
                  <p className="text-sm text-[#4E5D73]">
                    Voice sessions connect directly to Tabib AI&apos;s scheduling service with explicit confirmation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setVoiceModalOpen(false)}
                  className="rounded-full bg-[#0B0F17] px-6 py-2.5 text-sm font-semibold text-white"
                >
                  Continue in Chat
                </button>
              </>
            ) : (
              <>
                <div>
                  <h2
                    id="voice-modal-title"
                    className="font-display text-xl font-bold text-[#0B0F17] mb-1"
                  >
                    Optional Voice Mode Unavailable
                  </h2>
                  <p className="text-sm text-[#4E5D73]">
                    Retell AI voice credentials (RETELL_API_KEY and RETELL_AGENT_ID) are optional and not configured in this environment. Use the full Tabib AI text assistant for all bookings and confirmations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setVoiceModalOpen(false)}
                  className="rounded-full border border-[#DCE5F0] bg-[#F4F7FB] px-5 py-2.5 text-sm font-semibold text-[#0B0F17] hover:bg-[#E0F2FE]"
                >
                  Return to chat
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
