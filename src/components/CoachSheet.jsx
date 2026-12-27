import React, { useEffect, useRef, useState } from "react";
import { Copy, Send, Sparkles, X } from "lucide-react";
import {
  answerQuestion,
  buildCoachFacts,
  COACH_QUESTIONS,
} from "../lib/coachChat";
import { askCoach, coachStatus } from "../lib/supabase";
import { Modal } from "./Modal";

const CONSENT_KEY = "fitnessos_coach_consent";

export function CoachSheet({ context, firstQuestion, onToast, onClose }) {
  const answerFor = (question) => [
    { role: "you", text: question.label },
    { role: "coach", text: answerQuestion(question.key, context) },
  ];
  const [messages, setMessages] = useState(() =>
    firstQuestion ? answerFor(firstQuestion) : [],
  );
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiReady, setAiReady] = useState(false);
  const [agreed, setAgreed] = useState(
    () => localStorage.getItem(CONSENT_KEY) === "yes",
  );
  const endRef = useRef(null);

  useEffect(() => {
    let active = true;
    coachStatus()
      .then((res) => active && setAiReady(Boolean(res.ready)))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages, busy]);

  const send = async (e) => {
    e.preventDefault();
    const question = text.trim();
    if (!question || busy) return;
    const history = messages;
    setMessages([...history, { role: "you", text: question }]);
    setText("");
    setBusy(true);
    try {
      const { answer } = await askCoach({
        question,
        facts: buildCoachFacts(context),
        history,
      });
      setMessages((prev) => [
        ...prev,
        { role: "coach", text: answer, ai: true },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "coach", text: `I could not answer: ${err.message}` },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const copyForAssistant = async () => {
    const prompt = `You are my friendly training coach. I do gym, badminton and treks, and I want to lose fat and keep muscle. Explain what my numbers mean in very simple words, then tell me the three most useful things to do this week. Do not invent numbers.\n\n${buildCoachFacts(context)}`;
    try {
      await navigator.clipboard.writeText(prompt);
      onToast("Copied. Paste it into Gemini or ChatGPT.", "success");
    } catch {
      onToast("Could not copy.", "error");
    }
  };

  return (
    <Modal
      label="Your coach"
      onClose={onClose}
      keepOnBackdrop
      className="coach-panel"
    >
      <div className="row-between">
        <div className="row">
          <span className="coach-orb" aria-hidden="true">
            <Sparkles size={18} />
          </span>
          <div>
            <h3>Your coach</h3>
            <div className="tiny muted">
              Simple answers from your own numbers
            </div>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon-sm"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>

      <div className="coach-messages" aria-live="polite">
        {messages.length === 0 && (
          <p className="small muted">Pick a question to start.</p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`bubble ${m.role}`}>
            {m.text}
            {m.ai && (
              <div className="tiny muted">AI answer. It can be wrong.</div>
            )}
          </div>
        ))}
        {busy && <div className="bubble coach">Thinking…</div>}
        <div ref={endRef} />
      </div>

      <div className="quick-row">
        {COACH_QUESTIONS.map((q) => (
          <button
            key={q.key}
            type="button"
            className="chip"
            onClick={() => setMessages((prev) => [...prev, ...answerFor(q)])}
          >
            {q.label}
          </button>
        ))}
      </div>

      {aiReady && agreed && (
        <form onSubmit={send} className="row" style={{ gap: 8 }}>
          <input
            className="input"
            aria-label="Your question"
            placeholder="Ask anything about your training"
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-primary btn-icon"
            disabled={busy || !text.trim()}
            aria-label="Send"
          >
            <Send size={17} />
          </button>
        </form>
      )}
      {aiReady && !agreed && (
        <div className="stack-sm">
          <p className="tiny secondary">
            To answer typed questions, your training, sleep, heart rate, body
            and goal numbers go to Google Gemini. Your name, email, notes and
            routes stay here.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              localStorage.setItem(CONSENT_KEY, "yes");
              setAgreed(true);
            }}
          >
            I agree, let me type
          </button>
        </div>
      )}
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={copyForAssistant}
      >
        <Copy size={14} /> Copy my numbers for Gemini or ChatGPT
      </button>
    </Modal>
  );
}
