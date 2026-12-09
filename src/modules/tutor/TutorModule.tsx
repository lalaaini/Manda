import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Languages,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import { useLearning } from "../../context/LearningContext";
import { HSKLevel, TopicPack, TutorMessage } from "../../types";
import { generateTopicPack, sendTutorChat } from "../../services/geminiService";
import {
  isSpeechRecognitionSupported,
  speakChinese,
  startChineseListening,
} from "../../services/speechService";
import { SmartHanziText } from "../../components/ui/SmartHanziText";
import { HelpTooltip } from "../../components/ui/HelpTooltip";
import { MandaIcon } from "../../components/ui/MandaLogo";

const PRESET_TOPICS = [
  { id: "food", label: "Comida & Restaurantes", cn: "美食点餐" },
  { id: "travel", label: "Viagem & Aeroporto", cn: "旅行机场" },
  { id: "work", label: "Trabalho & Design", cn: "职场设计" },
  { id: "drama", label: "Séries & C-Dramas", cn: "影视追剧" },
  { id: "shop", label: "Compras & Barganha", cn: "逛街砍价" },
  { id: "health", label: "Saúde & Rotina", cn: "健康生活" },
  { id: "friends", label: "Conversa com Amigos", cn: "朋友聊天" },
];

type FailedChatTurn =
  | { kind: "start"; topic: string; level: HSKLevel }
  | {
      kind: "message";
      topic: string;
      level: HSKLevel;
      text: string;
      priorHistory: Array<{ role: "user" | "ai"; text: string }>;
    };

export function TutorModule() {
  const {
    profile,
    speechRate,
    addWordToReview,
    recordPracticeSession,
    showToast,
  } = useLearning();

  const [selectedLevel, setSelectedLevel] = useState<HSKLevel | "adaptive">("adaptive");
  const [topic, setTopic] = useState("Comida & Restaurantes");
  const [customTopicInput, setCustomTopicInput] = useState("");
  const [activeTab, setActiveTab] = useState<"roleplay" | "vocab" | "challenge">("roleplay");

  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [failedTurn, setFailedTurn] = useState<FailedChatTurn | null>(null);
  const [openTranslations, setOpenTranslations] = useState<Record<string, boolean>>({});
  const [openFeedbacks, setOpenFeedbacks] = useState<Record<string, boolean>>({});

  const chatReqIdRef = useRef(0);
  const packReqIdRef = useRef(0);

  const [isRecording, setIsRecording] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const stopRecRef = useRef<(() => void) | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const [topicPack, setTopicPack] = useState<TopicPack | null>(null);
  const [packLoading, setPackLoading] = useState(false);
  const [packError, setPackError] = useState<string | null>(null);
  const [savedVocabMap, setSavedVocabMap] = useState<Record<string, boolean>>({});
  const [challengeAnswers, setChallengeAnswers] = useState<Record<string, string>>({});

  const effectiveLevel: HSKLevel =
    selectedLevel === "adaptive" ? profile.targetHSK : selectedLevel;

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, chatLoading]);

  useEffect(() => {
    return () => {
      stopRecRef.current?.();
      chatReqIdRef.current += 1;
      packReqIdRef.current += 1;
    };
  }, []);

  const handleStartRoleplay = async (
    targetTopic: string = topic,
    levelOverride: HSKLevel = effectiveLevel
  ) => {
    const reqId = ++chatReqIdRef.current;
    setChatLoading(true);
    setChatError(null);
    setFailedTurn(null);
    setMessages([]);
    setOpenTranslations({});
    setOpenFeedbacks({});

    try {
      const reply = await sendTutorChat({
        topic: targetTopic,
        hskLevel: levelOverride,
        history: [],
        isStart: true,
        weakPoints: profile.weakPoints,
      });

      if (chatReqIdRef.current !== reqId) return;

      setMessages([
        {
          id: `ai-${Date.now()}`,
          role: "ai",
          personaName: reply.personaName,
          chinese: reply.chinese,
          pinyin: reply.pinyin,
          translation: reply.translation,
          segments: reply.segments,
          suggestions: reply.suggestions,
          feedback: reply.feedback,
          timestamp: Date.now(),
        },
      ]);
    } catch {
      if (chatReqIdRef.current !== reqId) return;
      setChatError("A IA está pensando no momento, tente novamente.");
      setFailedTurn({ kind: "start", topic: targetTopic, level: levelOverride });
    } finally {
      if (chatReqIdRef.current === reqId) {
        setChatLoading(false);
      }
    }
  };

  const executeUserTurn = async (
    outgoing: string,
    priorHistory: Array<{ role: "user" | "ai"; text: string }>,
    targetTopic: string,
    levelOverride: HSKLevel
  ) => {
    const reqId = ++chatReqIdRef.current;
    setChatLoading(true);
    setChatError(null);
    setFailedTurn(null);

    try {
      const reply = await sendTutorChat({
        topic: targetTopic,
        hskLevel: levelOverride,
        history: priorHistory,
        userMessage: outgoing,
        isStart: false,
        weakPoints: profile.weakPoints,
      });

      if (chatReqIdRef.current !== reqId) return;

      const aiMsgId = `ai-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: aiMsgId,
          role: "ai",
          personaName: reply.personaName,
          chinese: reply.chinese,
          pinyin: reply.pinyin,
          translation: reply.translation,
          segments: reply.segments,
          suggestions: reply.suggestions,
          feedback: reply.feedback,
          timestamp: Date.now(),
        },
      ]);

      if (reply.feedback?.hasFeedback) {
        setOpenFeedbacks((prev) => ({ ...prev, [aiMsgId]: true }));
      }

      recordPracticeSession({
        type: "tutor",
        accuracy: reply.feedback?.hasFeedback ? 82 : 92,
        label: `Roleplay: ${targetTopic}`,
        skillKey: "vocabulary",
      });
    } catch {
      if (chatReqIdRef.current !== reqId) return;
      setChatError("A IA está pensando no momento, tente novamente.");
      setFailedTurn({
        kind: "message",
        topic: targetTopic,
        level: levelOverride,
        text: outgoing,
        priorHistory,
      });
    } finally {
      if (chatReqIdRef.current === reqId) {
        setChatLoading(false);
      }
    }
  };

  const handleSendUserMessage = async (textOverride?: string) => {
    const outgoing = (textOverride ?? chatInput).trim();
    if (!outgoing || chatLoading) return;

    const priorHistory = messages.map((m) => ({ role: m.role, text: m.chinese }));

    const userMsg: TutorMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      chinese: outgoing,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setChatInput("");

    await executeUserTurn(outgoing, priorHistory, topic, effectiveLevel);
  };

  const handleRetryFailedTurn = () => {
    if (!failedTurn || chatLoading) return;
    if (failedTurn.kind === "start") {
      void handleStartRoleplay(failedTurn.topic, failedTurn.level);
    } else {
      void executeUserTurn(
        failedTurn.text,
        failedTurn.priorHistory,
        failedTurn.topic,
        failedTurn.level
      );
    }
  };

  const handleToggleVoice = () => {
    if (isRecording) {
      stopRecRef.current?.();
      stopRecRef.current = null;
      setIsRecording(false);
      return;
    }

    setVoiceNotice(null);
    if (!isSpeechRecognitionSupported()) {
      setVoiceNotice(
        "Reconhecimento de voz zh-CN não disponível neste navegador. Você pode digitar em Hanzi ou Pinyin normalmente."
      );
      return;
    }

    setIsRecording(true);
    stopRecRef.current = startChineseListening({
      onTranscript: (text) => setChatInput(text),
      onEnd: () => setIsRecording(false),
      onError: (msg) => {
        setVoiceNotice(msg);
        setIsRecording(false);
      },
    });
  };

  const handleLoadTopicPack = async (
    targetTopic: string = topic,
    levelOverride: HSKLevel = effectiveLevel
  ) => {
    const reqId = ++packReqIdRef.current;
    setPackLoading(true);
    setPackError(null);
    setChallengeAnswers({});
    try {
      const pack = await generateTopicPack({
        topic: targetTopic,
        hskLevel: levelOverride,
      });
      if (packReqIdRef.current !== reqId) return;
      setTopicPack(pack);
    } catch {
      if (packReqIdRef.current !== reqId) return;
      setPackError("A IA está pensando no momento, tente novamente.");
    } finally {
      if (packReqIdRef.current === reqId) {
        setPackLoading(false);
      }
    }
  };

  const handleApplyTopic = (newTopic: string, levelOverride: HSKLevel = effectiveLevel) => {
    const clean = newTopic.trim();
    if (!clean) return;
    setTopic(clean);
    setTopicPack(null);
    setChatError(null);
    setFailedTurn(null);
    if (activeTab === "roleplay") {
      void handleStartRoleplay(clean, levelOverride);
    } else {
      void handleLoadTopicPack(clean, levelOverride);
    }
  };

  const handleChangeLevel = (next: HSKLevel | "adaptive") => {
    setSelectedLevel(next);
    const nextLvl: HSKLevel = next === "adaptive" ? profile.targetHSK : next;
    setTopicPack(null);
    if (activeTab === "roleplay" && messages.length > 0) {
      void handleStartRoleplay(topic, nextLvl);
    } else if (activeTab !== "roleplay") {
      void handleLoadTopicPack(topic, nextLvl);
    }
  };

  const latestSuggestions =
    [...messages].reverse().find((m) => m.role === "ai")?.suggestions ?? [];

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Compact Page Title + Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#141418] dark:text-[#F5F5F7]">
            AI Chat & Roleplay
          </h1>
          <HelpTooltip
            title="Conversação Inteligente em Mandarim"
            content="Escolha qualquer tema abaixo para iniciar um diálogo real no seu nível HSK. O tutor mantém o histórico da conversa, oferece áudio nativo e corrige suas frases gentilmente."
            side="bottom"
          />
        </div>

        <div className="inline-flex items-center bg-[#F4F4F7] dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] rounded-full p-1 gap-0.5">
          {[
            { id: "roleplay" as const, label: "Roleplay" },
            { id: "vocab" as const, label: "Vocabulário" },
            { id: "challenge" as const, label: "Mini-Desafio" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                if ((tab.id === "vocab" || tab.id === "challenge") && !topicPack && !packLoading) {
                  void handleLoadTopicPack(topic, effectiveLevel);
                }
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? "bg-white dark:bg-[#24242C] text-[#141418] dark:text-[#F5F5F7] shadow-xs"
                  : "text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Topic & Level Control Bar */}
      <div className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2] mr-1">Nível:</span>
            <button
              type="button"
              onClick={() => handleChangeLevel("adaptive")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                selectedLevel === "adaptive"
                  ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-transparent"
                  : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
              }`}
            >
              Auto (HSK {profile.targetHSK})
            </button>
            {([1, 2, 3, 4, 5, 6, 7, 8, 9] as HSKLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => handleChangeLevel(lvl)}
                className={`px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  selectedLevel === lvl
                    ? "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] border-transparent"
                    : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#6E6E77] dark:text-[#9898A2] border-[#ECECF0] dark:border-white/[0.08] hover:text-[#141418] dark:hover:text-[#F5F5F7]"
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (customTopicInput.trim()) {
                handleApplyTopic(customTopicInput);
                setCustomTopicInput("");
              }
            }}
            className="flex items-center gap-2 lg:w-[400px]"
          >
            <input
              type="text"
              value={customTopicInput}
              onChange={(e) => setCustomTopicInput(e.target.value)}
              placeholder="Ou digite um assunto personalizado..."
              aria-label="Assunto personalizado para conversar com IA"
              className="flex-1 px-4 py-2 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-xs text-[#141418] dark:text-[#F5F5F7] placeholder:text-[#6E6E77] dark:placeholder:text-[#9898A2] focus:border-[#5B7CFA] focus:bg-white dark:focus:bg-[#16161B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!customTopicInput.trim() || chatLoading}
              className="px-4 py-2 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 disabled:opacity-40 transition-opacity whitespace-nowrap cursor-pointer"
            >
              Iniciar
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESET_TOPICS.map((item) => {
            const active = topic === item.label;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setCustomTopicInput("");
                  handleApplyTopic(item.label);
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer border ${
                  active
                    ? "bg-[#EEF1FF] dark:bg-[#202642] text-[#5B7CFA] dark:text-[#8BA3FF] border-[#5B7CFA]/40"
                    : "bg-[#F8F8FA] dark:bg-[#1E1E24] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                }`}
              >
                <span className={`font-hanzi ${active ? "text-[#5B7CFA] dark:text-[#8BA3FF]" : "text-[#6E6E77] dark:text-[#9898A2]"}`}>
                  {item.cn}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== TAB 1: ROLEPLAY CHAT ==================== */}
      {activeTab === "roleplay" && (
        <div className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-4 sm:p-6 space-y-4">
          {messages.length === 0 && !chatLoading ? (
            <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-[20px] p-8 sm:p-12 text-center space-y-5 border border-[#ECECF0] dark:border-white/[0.08]">
              <div className="flex justify-center">
                <MandaIcon size={58} variant="orb" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#141418] dark:text-[#F5F5F7] tracking-[-0.02em]">
                  Oi! Vamos praticar sobre “{topic}”?
                </h2>
                <p className="text-sm text-[#6E6E77] dark:text-[#9898A2]">
                  O tutor entra no personagem falando em nível HSK {effectiveLevel}, com áudio
                  nativo, sugestões de resposta e correção gentil.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleStartRoleplay(topic, effectiveLevel)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-sm font-semibold hover:opacity-90 transition-opacity shadow-xs cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Iniciar conversa em Mandarim
              </button>

              {chatError && (
                <div className="max-w-md mx-auto bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-4 flex items-center justify-between gap-3 text-left">
                  <div className="flex items-center gap-2.5">
                    <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                    <p className="text-xs font-semibold text-[#1A1A1A]">{chatError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRetryFailedTurn}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#2563EB] text-white text-[11px] font-semibold hover:bg-[#1D4ED8] shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Tentar novamente
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Active Chat Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2 text-xs font-medium text-[#6E6E77] dark:text-[#9898A2]">
                  <span className="w-2 h-2 rounded-full bg-[#4CE0B3]" />
                  <span>
                    <strong className="text-[#141418] dark:text-[#F5F5F7]">{topic}</strong> · HSK {effectiveLevel}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={chatLoading}
                  onClick={() => void handleStartRoleplay(topic, effectiveLevel)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B7CFA] dark:text-[#8BA3FF] hover:underline disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reiniciar cena
                </button>
              </div>

              {/* Messages Container */}
              <div
                ref={chatScrollRef}
                className="bg-[#F8F8FA] dark:bg-[#0E0E11] rounded-[20px] border border-[#ECECF0] dark:border-white/[0.08] p-4 sm:p-6 space-y-5 min-h-[340px] max-h-[520px] overflow-y-auto"
              >
                {messages.map((msg) => {
                  const isAI = msg.role === "ai";
                  const translationOpen = openTranslations[msg.id];
                  const feedbackOpen = openFeedbacks[msg.id];

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isAI ? "items-start" : "items-end"} gap-2`}
                    >
                      <div className={`flex items-start gap-2.5 max-w-[92%] sm:max-w-[80%] ${isAI ? "" : "flex-row-reverse"}`}>
                        {isAI && (
                          <div className="shrink-0 mt-0.5">
                            <MandaIcon size={34} variant="orb" />
                          </div>
                        )}
                        <div
                          className={`rounded-[20px] p-4 sm:p-5 space-y-3 ${
                            isAI
                              ? "bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] rounded-tl-sm shadow-xs"
                              : "bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] rounded-tr-sm shadow-xs"
                          }`}
                        >
                          {isAI && msg.personaName && (
                            <p className="text-[11px] font-semibold text-[#5B7CFA] dark:text-[#8BA3FF]">
                              {msg.personaName}
                            </p>
                          )}

                          {isAI && msg.segments && msg.segments.length > 0 ? (
                            <SmartHanziText
                              segments={msg.segments}
                              fallbackText={msg.chinese}
                              size="md"
                            />
                          ) : (
                            <p className="font-hanzi text-lg leading-relaxed">{msg.chinese}</p>
                          )}

                          {isAI && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => speakChinese(msg.chinese, { rate: speechRate })}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-xs font-semibold text-[#141418] dark:text-[#F5F5F7] hover:border-[#5B7CFA] cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                                Ouvir
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenTranslations((prev) => ({
                                    ...prev,
                                    [msg.id]: !prev[msg.id],
                                  }))
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2] hover:text-[#141418] dark:hover:text-[#F5F5F7] cursor-pointer"
                              >
                                <Languages className="w-3.5 h-3.5" />
                                {translationOpen ? "Ocultar tradução" : "Ver tradução"}
                              </button>
                            </div>
                          )}

                          {isAI && translationOpen && msg.translation && (
                            <p className="text-xs text-[#141418] dark:text-[#F5F5F7] bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-xl p-3 border border-[#ECECF0] dark:border-white/[0.08]">
                              {msg.translation}
                            </p>
                          )}
                        </div>
                      </div>

                      {isAI && msg.feedback?.hasFeedback && (
                        <div className="max-w-[90%] sm:max-w-[78%] w-full bg-[#F0FDF4] border border-[#BBF7D0] rounded-2xl px-4 py-3 text-xs space-y-2">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenFeedbacks((prev) => ({
                                ...prev,
                                [msg.id]: !prev[msg.id],
                              }))
                            }
                            className="w-full flex items-center justify-between gap-2 font-semibold text-[#15803D] cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-[#16A34A]" />
                              Feedback gentil sobre sua frase
                            </span>
                            {feedbackOpen ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>

                          <AnimatePresence>
                            {feedbackOpen && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="space-y-2 overflow-hidden pt-1"
                              >
                                {msg.feedback.praisePt && (
                                  <p className="text-[#15803D] font-medium">
                                    {msg.feedback.praisePt}
                                  </p>
                                )}
                                <p className="text-[#333333] leading-relaxed">
                                  {msg.feedback.explanationPt}
                                </p>
                                {msg.feedback.naturalAlternativeHanzi && (
                                  <div className="bg-white rounded-xl p-2.5 border border-[#DCFCE7] flex items-center justify-between gap-2">
                                    <div>
                                      <p className="text-[10px] font-semibold text-[#6B7280]">
                                        Forma ainda mais nativa:
                                      </p>
                                      <p className="font-hanzi text-sm font-bold text-[#1A1A1A]">
                                        {msg.feedback.naturalAlternativeHanzi}
                                      </p>
                                      <p className="text-[11px] text-[#6B7280]">
                                        {msg.feedback.naturalAlternativePinyin}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        speakChinese(msg.feedback!.naturalAlternativeHanzi, {
                                          rate: speechRate,
                                        })
                                      }
                                      aria-label="Ouvir forma nativa"
                                      className="p-2 rounded-xl bg-[#F8F9FA] text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                                    >
                                      <Volume2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Animated Typing Indicator ("digitando...") */}
                {chatLoading && (
                  <div role="status" aria-live="polite" className="flex items-start gap-2.5">
                    <div className="shrink-0 mt-0.5">
                      <MandaIcon size={34} variant="orb" />
                    </div>
                    <div className="inline-flex items-center gap-2.5 bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] rounded-[20px] rounded-tl-sm px-4 py-3 text-xs font-semibold text-[#6E6E77] dark:text-[#9898A2] shadow-xs">
                      <span className="inline-flex items-center gap-1" aria-hidden="true">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#5B7CFA] animate-bounce [animation-delay:-0.25s]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C5A3FF] animate-bounce [animation-delay:-0.12s]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#4CE0B3] animate-bounce" />
                      </span>
                      <span>Tutor está digitando...</span>
                    </div>
                  </div>
                )}
              </div>

              {chatError && (
                <div className="bg-[#FEF2F2] dark:bg-[#2A1417] border border-[#FECACA] dark:border-[#7F1D1D]/60 rounded-[20px] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <AlertCircle className="w-4 h-4 text-[#DC2626] dark:text-[#F87171] shrink-0" />
                    <p className="text-xs font-semibold text-[#141418] dark:text-[#F5F5F7]">{chatError}</p>
                  </div>
                  {failedTurn && (
                    <button
                      type="button"
                      onClick={handleRetryFailedTurn}
                      disabled={chatLoading}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 disabled:opacity-40 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Tentar novamente
                    </button>
                  )}
                </div>
              )}

              {latestSuggestions.length > 0 && !chatLoading && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#6E6E77] dark:text-[#9898A2] px-1">
                    Sugestões rápidas (clique para responder):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {latestSuggestions.map((sug, i) => (
                      <button
                        key={`${sug.hanzi}-${i}`}
                        type="button"
                        onClick={() => void handleSendUserMessage(sug.hanzi)}
                        className="text-left px-3.5 py-2 rounded-[16px] bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA] transition-colors cursor-pointer"
                      >
                        <span className="block font-hanzi text-sm font-bold text-[#141418] dark:text-[#F5F5F7]">
                          {sug.hanzi}
                        </span>
                        <span className="block text-[11px] text-[#6E6E77] dark:text-[#9898A2]">
                          {sug.pinyin} · {sug.translation}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Chat Input + Voice Microphone */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendUserMessage();
                }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  aria-label={isRecording ? "Parar gravação de voz" : "Falar em Mandarim"}
                  className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 border transition-colors cursor-pointer ${
                    isRecording
                      ? "bg-[#DC2626] text-white border-[#DC2626] animate-pulse"
                      : "bg-[#F8F8FA] dark:bg-[#1E1E24] border-[#ECECF0] dark:border-white/[0.08] text-[#141418] dark:text-[#F5F5F7] hover:border-[#5B7CFA]"
                  }`}
                >
                  {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>

                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  disabled={chatLoading}
                  placeholder="Responda em Hanzi, Pinyin ou use o microfone zh-CN..."
                  aria-label="Digite sua resposta para o tutor"
                  className="flex-1 px-4 py-3 rounded-full bg-[#F8F8FA] dark:bg-[#1E1E24] border border-[#ECECF0] dark:border-white/[0.08] text-sm text-[#141418] dark:text-[#F5F5F7] placeholder:text-[#6E6E77] dark:placeholder:text-[#9898A2] focus:border-[#5B7CFA] focus:bg-white dark:focus:bg-[#16161B] focus:outline-none disabled:opacity-60"
                />

                <button
                  type="submit"
                  disabled={!chatInput.trim() || chatLoading}
                  aria-label="Enviar mensagem"
                  className="w-11 h-11 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] hover:opacity-90 disabled:opacity-35 flex items-center justify-center shrink-0 transition-opacity cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>

              {voiceNotice && (
                <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-xl px-3.5 py-2 border border-[#ECECF0] dark:border-white/[0.08]">
                  {voiceNotice}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: VOCABULARY PACK ==================== */}
      {activeTab === "vocab" && (
        <div className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#141418] dark:text-[#F5F5F7]">
                Vocabulário de “{topic}” (HSK {effectiveLevel})
              </h2>
              {topicPack?.summaryPt && (
                <p className="text-xs text-[#6E6E77] dark:text-[#9898A2] mt-0.5">{topicPack.summaryPt}</p>
              )}
            </div>
            <button
              type="button"
              disabled={packLoading}
              onClick={() => void handleLoadTopicPack(topic, effectiveLevel)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
            >
              {packLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {topicPack ? "Gerar Novo Pacote" : "Gerar Pacote com IA"}
            </button>
          </div>

          {packLoading && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-44 rounded-2xl bg-[#F8F8FA] dark:bg-[#1E1E24]" />
              ))}
            </div>
          )}

          {packError && (
            <div className="bg-[#FEF2F2] dark:bg-[#2A1417] border border-[#FECACA] dark:border-[#7F1D1D]/60 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-[#141418] dark:text-[#F5F5F7]">
                <AlertCircle className="w-4 h-4 text-[#DC2626] dark:text-[#F87171] shrink-0" />
                <span>{packError}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleLoadTopicPack(topic, effectiveLevel)}
                className="px-3.5 py-1.5 rounded-full bg-[#141418] dark:bg-[#F5F5F7] text-white dark:text-[#141418] font-semibold cursor-pointer"
              >
                Tentar novamente
              </button>
            </div>
          )}

          {topicPack && !packLoading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {topicPack.vocab.map((item) => {
                const saved = savedVocabMap[item.hanzi];
                return (
                  <div
                    key={item.hanzi}
                    className="bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-[20px] p-5 border border-[#ECECF0] dark:border-white/[0.08] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-hanzi text-2xl font-bold text-[#141418] dark:text-[#F5F5F7]">
                            {item.hanzi}
                          </p>
                          <p className="text-xs font-semibold text-[#5B7CFA] dark:text-[#8BA3FF]">{item.pinyin}</p>
                          <p className="text-sm font-semibold text-[#141418] dark:text-[#F5F5F7] mt-0.5">
                            {item.meaning}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => speakChinese(item.hanzi, { rate: speechRate })}
                          aria-label={`Ouvir ${item.hanzi}`}
                          className="p-2 rounded-full bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] text-[#5B7CFA] hover:border-[#5B7CFA] transition-colors cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="bg-white dark:bg-[#16161B] rounded-xl p-3 border border-[#ECECF0] dark:border-white/[0.08] space-y-1">
                        <SmartHanziText
                          segments={item.exampleSegments}
                          fallbackText={item.exampleHanzi}
                          size="sm"
                        />
                        <p className="text-[11px] text-[#6E6E77] dark:text-[#9898A2]">{item.exampleTranslation}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        addWordToReview(
                          { hanzi: item.hanzi, pinyin: item.pinyin, meaning: item.meaning },
                          effectiveLevel
                        );
                        setSavedVocabMap((prev) => ({ ...prev, [item.hanzi]: true }));
                      }}
                      className={`w-full py-2.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                        saved
                          ? "bg-[#E6FAF3] dark:bg-[#122D26] text-[#15805D] dark:text-[#4CE0B3] border-transparent"
                          : "bg-white dark:bg-[#16161B] text-[#141418] dark:text-[#F5F5F7] border-[#ECECF0] dark:border-white/[0.08] hover:border-[#5B7CFA]"
                      }`}
                    >
                      {saved ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Salvo para revisar
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          Salvar para revisar
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: TOPIC MINI-CHALLENGE ==================== */}
      {activeTab === "challenge" && (
        <div className="bg-white dark:bg-[#16161B] border border-[#ECECF0] dark:border-white/[0.08] shadow-[0_4px_20px_rgba(20,20,24,0.04)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] rounded-[24px] p-5 sm:p-6 space-y-5">
          {packLoading ? (
            <div className="bg-[#F8F8FA] dark:bg-[#1E1E24] rounded-2xl p-8 text-center text-sm text-[#6E6E77] dark:text-[#9898A2] flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#5B7CFA]" />
              Montando 3 desafios práticos sobre “{topic}”...
            </div>
          ) : packError ? (
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-4 flex items-center justify-between gap-3 text-xs">
              <span>{packError}</span>
              <button
                type="button"
                onClick={() => void handleLoadTopicPack(topic, effectiveLevel)}
                className="px-3 py-1.5 rounded-xl bg-[#2563EB] text-white font-semibold cursor-pointer"
              >
                Tentar novamente
              </button>
            </div>
          ) : topicPack ? (
            <div className="space-y-4">
              {topicPack.miniChallenge.map((q, idx) => {
                const picked = challengeAnswers[q.id];
                const isRight = picked === q.correctAnswer;
                return (
                  <div
                    key={q.id}
                    className="bg-[#F8F9FA] rounded-2xl p-5 sm:p-6 border border-[#E5E7EB] space-y-4"
                  >
                    <p className="text-xs font-semibold text-[#6B7280]">
                      Desafio {idx + 1} de {topicPack.miniChallenge.length} · {q.instructionPt}
                    </p>
                    <SmartHanziText
                      segments={q.segments}
                      fallbackText={q.promptHanzi}
                      size="md"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt) => {
                        const selected = picked === opt;
                        const correct = opt === q.correctAnswer;
                        let cls =
                          "bg-white text-[#1A1A1A] border-[#E5E7EB] hover:border-[#2563EB]";
                        if (picked) {
                          if (correct) cls = "bg-[#F0FDF4] text-[#15803D] border-[#22C55E]";
                          else if (selected) cls = "bg-[#FEF2F2] text-[#B91C1C] border-[#EF4444]";
                          else cls = "bg-white text-[#9CA3AF] opacity-60 border-transparent";
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={Boolean(picked)}
                            onClick={() => {
                              const next = { ...challengeAnswers, [q.id]: opt };
                              setChallengeAnswers(next);
                              if (Object.keys(next).length === topicPack.miniChallenge.length) {
                                const hits = topicPack.miniChallenge.filter(
                                  (item) => next[item.id] === item.correctAnswer
                                ).length;
                                const acc = Math.round(
                                  (hits / topicPack.miniChallenge.length) * 100
                                );
                                recordPracticeSession({
                                  type: "tutor",
                                  accuracy: acc,
                                  label: `Desafio: ${topic}`,
                                  skillKey: "reading",
                                });
                                showToast(
                                  `Mini-desafio concluído (${hits}/${topicPack.miniChallenge.length})`,
                                  "Seu progresso foi registrado.",
                                  "mint"
                                );
                              }
                            }}
                            className={`p-3.5 rounded-xl text-left text-sm font-semibold border transition-colors cursor-pointer flex items-center justify-between gap-2 ${cls}`}
                          >
                            <span className="font-hanzi">{opt}</span>
                            {picked && correct && <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />}
                            {picked && selected && !correct && <XCircle className="w-4 h-4 text-[#EF4444] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                    {picked && (
                      <p className="text-xs text-[#333333] bg-white rounded-xl p-3 border border-[#E5E7EB]">
                        <strong className={isRight ? "text-[#16A34A]" : "text-[#DC2626]"}>
                          {isRight ? "Acertou! " : "Explicação: "}
                        </strong>
                        {q.explanationPt}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-[#F8F9FA] rounded-2xl p-8 text-center space-y-3">
              <p className="text-sm text-[#6B7280]">
                Gere o pacote do tema “{topic}” para desbloquear as 3 perguntas práticas.
              </p>
              <button
                type="button"
                onClick={() => void handleLoadTopicPack(topic, effectiveLevel)}
                className="px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] cursor-pointer"
              >
                Gerar Desafio do Tema
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
