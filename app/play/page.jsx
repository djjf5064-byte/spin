"use client";
import { useState, useEffect, useRef } from "react";
import {
  Ticket,
  Trophy,
  Sparkles,
  ArrowRight,
  LoaderCircle,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import confetti from "canvas-confetti";
import { Social } from "./Social";
import { advance, words } from "../words";

async function request(game, action, round, extra = {}) {
  const response = await fetch("/api/claims", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ game, action, round, ...extra }),
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw Error();
  return response.json();
}
export default function Play() {
  const [session, setSession] = useState(null);
  const [state, setState] = useState({ score: 0, round: 0, status: "ready" });
  const [answer, setAnswer] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [gain, setGain] = useState(0);
  const [syncing, setSyncing] = useState(true);
  const reduce = useReducedMotion();
  const lock = useRef(false);
  const { round, score, status } = state;
  const pending = status === "pending";
  const done = score === 100;
  const word = session?.game ? state.word : words[round];
  const social = score === 0;
  const declined = status === "declined";
  useEffect(() => {
    if (!declined || !session) return;
    const timer = setTimeout(() => {
      sessionStorage.setItem(
        "spinlyRetry",
        JSON.stringify({
          country: session.country,
          prize: session.prize,
          game: session.game,
          token: session.token,
        }),
      );
      sessionStorage.removeItem("spinlyPlay");
      location.replace("/");
    }, 2600);
    return () => clearTimeout(timer);
  }, [declined, session]);
  useEffect(() => {
    if (!session?.game || syncing || pending || sending || declined || done)
      return;
    let canceled = false;
    async function refresh() {
      if (document.hidden) return;
      try {
        const next = await request(session.game, "status");
        if (canceled || lock.current) return;
        if (
          next.social?.version !== state.social?.version ||
          next.word !== state.word ||
          next.round !== round ||
          next.status === "pending" ||
          next.status === "declined"
        ) {
          setAnswer("");
          setNotice("");
          setState(next);
        }
      } catch {
        /* A submission rechecks the current settings. */
      }
    }
    const timer = setInterval(refresh, 12000);
    window.addEventListener("focus", refresh);
    return () => {
      canceled = true;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [session, state, syncing, sending]);
  async function confirm(tasks, username) {
    if (lock.current || !social) return;
    lock.current = true;
    setSending(true);
    setNotice("");
    try {
      const next = session.game
        ? await request(session.game, "social", 0, {
            tasks,
            username,
            version: state.social.version,
          })
        : { score: 0, round: 0, status: "pending" };
      if (!next.score && next.status === "ready")
        setNotice("The checklist changed. Please review the current tasks.");
      apply(next);
    } catch {
      setNotice("Couldn’t confirm the checklist. Try again.");
    } finally {
      lock.current = false;
      setSending(false);
    }
  }

  useEffect(() => {
    const saved = JSON.parse(sessionStorage.getItem("spinlyPlay") || "null");
    if (!saved) {
      location.replace("/");
      return;
    }
    setSession(saved);
    if (!saved.game) {
      if (saved.state) setState(saved.state);
      setSyncing(false);
    }
  }, []);
  function apply(next) {
    if (next.status === "pending" && !next.word) next = { ...next, word };
    setState(next);
    setSyncing(false);
    if (!syncing && next.score > score) {
      setGain(next.score - score);
      setAnswer("");
      if (!reduce)
        confetti({
          particleCount: next.score === 100 ? 135 : 32,
          spread: 75,
          origin: { y: 0.42 },
          colors: ["#ffcc42", "#9655ff", "#e44acf"],
        });
    }
    if (!session.game && next.status !== "pending")
      sessionStorage.setItem(
        "spinlyPlay",
        JSON.stringify({ ...session, state: next }),
      );
  }
  useEffect(() => {
    if (!session || notice || (!pending && !syncing)) return;
    let cancelled = false;
    const timer = setTimeout(
      async () => {
        try {
          const next = session.game
            ? await request(session.game, "status")
            : social
              ? { round: 0, score: 10, status: "ready" }
              : { round: round + 1, score: advance(score), status: "accepted" };
          if (!cancelled) apply(next);
        } catch {
          if (!cancelled) {
            setNotice("Couldn’t check your progress. Refresh to try again.");
            setSyncing(true);
          }
        }
      },
      syncing ? 0 : social && !session.game ? 5000 : 1400,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [session, state, syncing, notice]);
  async function submit(e) {
    e.preventDefault();
    if (pending || syncing || lock.current || done) return;
    setGain(0);
    if (answer.trim().normalize("NFC").toUpperCase() !== word) {
      setNotice("Try again. Type the word shown above.");
      return;
    }
    lock.current = true;
    setNotice("");
    setSending(true);
    try {
      if (session.game) {
        const next = await request(session.game, "submit", round, {
          answer: answer.trim().normalize("NFC").toUpperCase(),
        });
        if (next.status === "mismatch") {
          setNotice("The word changed. Type the new word above.");
          setAnswer("");
        }
        apply(next);
      } else setState({ ...state, status: "pending" });
    } catch {
      setNotice("Couldn’t confirm submission. Refresh to check this round.");
      setSyncing(true);
    } finally {
      lock.current = false;
      setSending(false);
    }
  }
  if (!session) return null;
  return (
    <main className="word-page">
      <div className="word-wrap">
        <div className="flex justify-between items-center gap-2 mb-6">
          <b className="flex items-center gap-2 text-2xl">
            <Ticket className="-rotate-12 text-purple-300" /> Spinly
          </b>
          <span className="text-sm text-purple-100">#{session.ticket}</span>
        </div>
        <article className="word-card">
          <div className="flex justify-between items-end gap-3 mb-4">
            <div>
              <span className="flex items-center gap-2 font-semibold text-purple-700">
                <Sparkles size={17} />{" "}
                {social ? "Getting started" : "Word challenge"}
              </span>
              <h2 style={{ margin: 0 }}>
                {done
                  ? "Challenge complete!"
                  : social
                    ? state.social?.title || "Get your first 10%"
                    : "Your progress"}
              </h2>
            </div>
            <strong className="text-4xl text-purple-700">{score}%</strong>
          </div>
          <div
            role="progressbar"
            aria-label="Word challenge"
            aria-valuenow={score}
            aria-valuemin={0}
            aria-valuemax={100}
            className="word-track"
          >
            <motion.div
              initial={false}
              animate={{ width: score + "%" }}
              transition={{ duration: reduce ? 0 : 0.85, ease: "easeOut" }}
            />
          </div>
          <div className="flex justify-between my-3 text-sm">
            <span>
              {social
                ? "Step 1 of 2"
                : round + " " + (round === 1 ? "word" : "words") + " accepted"}
            </span>
            {gain > 0 && (
              <motion.b
                key={round}
                className="text-green-700"
                initial={{ opacity: 0, y: reduce ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                +{gain}% added
              </motion.b>
            )}
          </div>
          {syncing ? (
            <p role="status">{notice || "Checking your progress…"}</p>
          ) : declined ? (
            <p role="alert" className="my-6">
              Please try again with the correct information. Returning to your
              delivery form…
            </p>
          ) : social ? (
            <>
              {notice && <p role="alert">{notice}</p>}
              {pending && (
                <div role="status" className="text-center py-7">
                  <LoaderCircle
                    className="animate-spin mx-auto text-purple-700 mb-4"
                    size={40}
                  />
                  <h2>Waiting for approval</h2>
                  <p>
                    Once your social tasks are approved, you’ll earn 10% and
                    unlock the word game.
                  </p>
                </div>
              )}
              <Social
                status={status}
                key={state.social?.version}
                settings={state.social}
                confirm={confirm}
                disabled={sending || pending}
              />
            </>
          ) : done ? (
            <div className="text-center py-6">
              <Trophy size={72} className="mx-auto text-amber-500 mb-4" />
              {session.giveaway ? (
                <p>
                  You reached 100%. Your ticket is in the delivery queue. Keep
                  ticket #{session.ticket} and contact{" "}
                  {session.giveaway.support} with delivery questions.
                </p>
              ) : (
                "You reached 100%. Thanks for playing!"
              )}
            </div>
          ) : (
            <form onSubmit={submit}>
              <div className="word-prompt">
                <span>Round {round + 1}</span>
                <strong
                  style={word?.length > 9 ? { fontSize: "1.3rem" } : undefined}
                >
                  {word}
                </strong>
              </div>
              <label>
                Type the word above
                <input
                  autoComplete="off"
                  maxLength={20}
                  spellCheck="false"
                  autoCapitalize="characters"
                  value={answer}
                  onChange={(e) => {
                    setNotice("");
                    setAnswer(e.target.value);
                  }}
                  disabled={pending || syncing || sending || !word}
                  placeholder="Game word"
                  required
                />
              </label>
              <p role="status" className="text-sm text-purple-800">
                {notice ||
                  (pending
                    ? "Waiting for approval…"
                    : status === "declined"
                      ? "Please try again with the correct information."
                      : status === "expired"
                        ? "Review timed out. Submit again."
                        : "Each approved word adds 2–5 percentage points.")}
              </p>
              <button
                className="primary flex justify-center items-center gap-2 disabled:opacity-65"
                disabled={pending || syncing || sending || !word}
              >
                {pending ? (
                  <>
                    <LoaderCircle className="animate-spin" size={19} />
                    Checking…
                  </>
                ) : (
                  <>
                    Submit word <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>
          )}
          <p className="text-sm text-center text-slate-600">
            {session.giveaway ? (
              <>
                {session.giveaway.organizer} ·{" "}
                <a
                  className="underline"
                  href={session.giveaway.rules}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Rules & privacy
                </a>
              </>
            ) : (
              <>
                Free demo ·{" "}
                {session.game ? "Organizer review" : "Simulated approval"} · No
                real prizes
              </>
            )}
          </p>
        </article>
        <button
          className="mt-5 block mx-auto text-purple-100"
          onClick={() => {
            sessionStorage.removeItem("spinlyPlay");
            location.replace("/");
          }}
        >
          {done ? "Back to Spinly" : "End game"}
        </button>
      </div>
    </main>
  );
}
