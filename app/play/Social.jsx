import { platformNames, handleFor } from "../socialHandles";
import { useState } from "react";
import { ArrowUpRight, UserPlus, Repeat2, AtSign } from "lucide-react";

const sample = {
  username: "@Spinly",
  platform: "instagram",
  title: "Get your first 10%",
  intro: "Complete all three tasks, then confirm below.",
  rule1: "Subscribe to our page",
  rule2: "Repost our latest post",
  rule3: "Tag a friend on the post",
  button: "Submit for review",
};

export function Social({ settings = sample, confirm, disabled, status }) {
  const [tasks, check] = useState([false, false, false]);
  const [username, setUsername] = useState("");
  const handle = handleFor(settings.platform, username);
  const platform = platformNames[settings.platform] || "social";

  const demo = settings === sample;
  const ready = demo || !!(settings.page && settings.post);
  return (
    <form
      hidden={status === "pending"}
      className="social"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !disabled && handle && tasks.every(Boolean))
          confirm(tasks, handle);
      }}
    >
      <div className="mt-5 mb-4">
        <b className="text-purple-700 text-xl">
          {platform} {settings.username}
        </b>
        <p>{settings.intro}</p>
      </div>
      {!ready && (
        <p role="status">
          The organizer hasn’t published the page and post yet. Please check
          back later.
        </p>
      )}
      {[UserPlus, Repeat2, AtSign].map((Icon, i) => {
        const href = i === 0 ? settings.page : settings.post;
        return (
          <div key={i} className="task-line">
            <label>
              <Icon className="text-purple-700 shrink-0" size={21} />
              <span>{settings["rule" + (i + 1)]}</span>
              <input
                type="checkbox"
                disabled={!ready || disabled}
                checked={tasks[i]}
                onChange={() => check(tasks.map((v, j) => (j === i ? !v : v)))}
              />
            </label>
            {href && (
              <a target="_blank" rel="noopener noreferrer" href={href}>
                Open {i === 0 ? "page" : "post"} <ArrowUpRight size={15} />
              </a>
            )}
          </div>
        );
      })}
      <label className="block mt-4">
        Your {platform} username
        <input
          type="text"
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={51}
          placeholder="@yourname"
          aria-describedby="social-help"
          disabled={!ready || disabled}
        />
      </label>
      <p id="social-help" className="text-sm text-slate-600">
        {demo
          ? "Use a fictional username. This demo simulates review."
          : "The organizer will receive your public username and ticket to check the three tasks. Never enter a password or verification code."}
      </p>
      {username && !handle && (
        <p role="alert" className="text-sm text-red-700">
          Enter a valid {platform} username, without a profile link.
        </p>
      )}
      {status === "socialDeclined" && (
        <p role="alert" className="mt-2 text-red-700">
          We couldn’t confirm all three tasks. Check your username and try
          again.
        </p>
      )}
      {status === "expired" && (
        <p role="alert">Review timed out. Please submit again.</p>
      )}
      <button
        className="primary disabled:opacity-50"
        disabled={disabled || !ready || !handle || !tasks.every(Boolean)}
      >
        {settings.button} · {tasks.filter(Boolean).length}/3
      </button>
    </form>
  );
}
