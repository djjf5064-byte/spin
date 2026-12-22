"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Ticket,
  X,
  LoaderCircle,
  CheckCircle,
  Clock,
  XCircle,
} from "lucide-react";
import countries, { fields } from "./countries";

import {
  Stepper,
  StepperItem,
  StepperTrigger,
  StepperIndicator,
  StepperSeparator,
} from "./ui/stepper";

const steps = [
  ["Country", "Choose your country"],
  ["Details", "Your personal details"],
  ["Confirm", "Confirm your participation"],
  ["Recap", "Review your details"],
];

function Flags({ choose, options = countries }) {
  return (
    <>
      <p>
        Only residents of the listed countries and regions can participate.
        Select where you live.
      </p>
      <div className="flags">
        {options.map((c) => (
          <button key={c.id} onClick={() => choose(c)}>
            <img
              alt=""
              width="45"
              height="45"
              src={"/flags/" + c.id + ".svg"}
            />
            {c.name}
          </button>
        ))}
      </div>
      <button
        className="text-purple-800 underline min-h-11"
        onClick={() => choose(null)}
      >
        My location isn’t listed
      </button>
    </>
  );
}

export function ClaimSteps({
  initialCountry,
  options = countries,
  choose,
  prize,
  onExit,
  submit,
  giveaway,
  displayPrize,
}) {
  const [step, setStep] = useState(initialCountry ? 2 : 1);
  const [outside, setOutside] = useState(false);
  const [selected, select] = useState(initialCountry);
  const country = options.find((c) => c.id === selected) || options[0];
  const [details, setDetails] = useState({});
  const [consent, setConsent] = useState({});
  const heading = useRef(null);
  useEffect(() => {
    const el = heading.current;
    const dialog = el.closest("dialog");
    if (dialog) {
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
    } else if (onExit) window.scrollTo(0, 0);
    else if (el.getBoundingClientRect().top < 0) el.scrollIntoView();
    el.focus({ preventScroll: true });
  }, [step, outside]);
  const [postal, setPostal] = useState("");
  const [games, setGames] = useState([""]);
  const [invalid, setInvalid] = useState(false);
  const consolePrize = prize === "PS5 Pro" || prize === "Xbox";
  function send(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (giveaway && !country.pattern.test(postal)) {
      setInvalid(true);
      e.currentTarget.elements.namedItem("Postal code").focus();
      return;
    }
    setDetails(data);
    setStep(3);
  }
  const gameList = games.map((g) => g.trim()).filter(Boolean);
  function sendRequest() {
    if (!giveaway) {
      return submit({
        action: "join",
        country: country.id,
        prize,
        player: details.Player.trim(),
        favorite: details.Favorite.trim(),
        consent: consent.consent,
      });
    }
    submit({
      data: { ...details, ...consent },
      country: country.id,
      prize,
      games: consolePrize ? gameList : [],
    });
  }
  const progress = (
    <>
      <h2 ref={heading} tabIndex={-1} className="outline-none">
        <span className="sr-only">
          Step {step} of {steps.length}.{" "}
        </span>
        {outside ? "Not eligible" : steps[step - 1][1]}
      </h2>
      <Stepper value={step} onValueChange={setStep} aria-label="Claim progress">
        {steps.map(([label], i) => (
          <StepperItem key={label} step={i + 1}>
            <StepperTrigger>
              <StepperIndicator />
              {label}
            </StepperTrigger>
            {i < steps.length - 1 && <StepperSeparator />}
          </StepperItem>
        ))}
      </Stepper>
      {step === 1 &&
        (outside ? (
          <>
            <p>
              Participation is limited to residents of the listed locations.
            </p>
            <button className="primary" onClick={() => setOutside(false)}>
              Back to locations
            </button>
          </>
        ) : (
          <Flags
            options={options}
            choose={(c) => {
              if (!c) return setOutside(true);
              if (selected !== c.id) {
                setPostal("");
                setInvalid(false);
              }
              select(c.id);
              choose(c);
              setStep(2);
            }}
          />
        ))}
    </>
  );
  const popup = onExit && step === 1;
  return (
    <div
      className={onExit && !popup ? "claim-flow claim-page" : "claim-flow"}
      data-step={step}
    >
      {popup ? (
        <dialog
          className="claim-dialog"
          aria-label="Choose your country"
          onCancel={onExit}
        >
          <button
            className="float-right p-1"
            aria-label="Close"
            onClick={onExit}
          >
            <X />
          </button>
          {progress}
        </dialog>
      ) : (
        <>
          {onExit && (
            <div className="mb-6 flex items-center justify-between">
              <div className="flex items-center gap-2 text-2xl font-extrabold text-violet-800">
                <Ticket className="-rotate-12" size={30} />
                Spinly
              </div>
              <button
                className="flex min-h-11 items-center gap-1.5 text-sm font-medium text-violet-800"
                onClick={onExit}
              >
                <ArrowLeft size={16} />
                Back to wheel
              </button>
            </div>
          )}
          {progress}
        </>
      )}
      <form hidden={step !== 2} autoComplete="off" onSubmit={send}>
        <div className="flex items-center gap-2 mb-3">
          <img
            src={"/flags/" + country.id + ".svg"}
            width="28"
            className="rounded-full"
            alt=""
          />
          <b>{country.name}</b>
          <button
            type="button"
            className="ml-auto text-purple-700 min-h-11"
            onClick={() => setStep(1)}
          >
            Change
          </button>
        </div>
        <p className="rounded-xl bg-purple-50 p-3 mb-3">
          <b>
            {!giveaway && "Wheel symbol · "}
            {displayPrize || prize}
          </b>
          <br />
          {giveaway
            ? "After approval, complete the social tasks and reach 100% in the word game within two hours for delivery. No fees."
            : "Play for points only. No prizes or deliveries."}
        </p>
        {!giveaway ? (
          <>
            <label>
              First name or nickname
              <input
                name="Player"
                autoComplete="nickname"
                required
                maxLength={40}
                pattern={String.raw`.*\S.*`}
                placeholder="Your player name"
              />
            </label>
            <label>
              Favorite game (optional)
              <input
                name="Favorite"
                maxLength={70}
                placeholder="Which game do you play most?"
              />
            </label>
            <p className="my-4 text-sm text-slate-600">
              After approval, follow the page, repost the latest post and tag a
              friend. You’ll enter your public username on that screen.
            </p>
          </>
        ) : (
          <>
            {prize !== "$500 Gift Card" && (
              <label>
                Preferred color (optional)
                <input
                  name="Color"
                  maxLength={40}
                  placeholder="Enter your preferred color"
                />
              </label>
            )}
            {fields.slice(0, 4).map((k) => (
              <label key={k}>
                {k}
                <input
                  name={k}
                  required
                  pattern={
                    k === "Email"
                      ? String.raw`\S+@\S+\.\S+`
                      : String.raw`.*\S.*`
                  }
                  maxLength={90}
                  type={k === "Email" ? "email" : "text"}
                />
              </label>
            ))}
            <label>
              Postal code · {country.example}
              <input
                required
                name="Postal code"
                maxLength={10}
                placeholder={country.example}
                value={postal}
                aria-invalid={invalid}
                aria-describedby={invalid ? "postal-error" : undefined}
                onChange={(e) => {
                  setPostal(e.target.value.toUpperCase());
                  setInvalid(false);
                }}
              />
            </label>
            {invalid && (
              <p id="postal-error" role="alert" className="text-red-700 mb-3">
                Use the format {country.example} for {country.name}.
              </p>
            )}
            {consolePrize &&
              games.map((game, i) => (
                <label key={i}>
                  Game {i + 1} (optional)
                  <input
                    maxLength={70}
                    value={game}
                    onChange={(e) =>
                      setGames(
                        games.map((g, j) => (j === i ? e.target.value : g)),
                      )
                    }
                  />
                </label>
              ))}
            {consolePrize &&
              games.length < 10 &&
              games.every((g) => g.trim()) && (
                <button
                  type="button"
                  className="block text-purple-700 mb-2"
                  onClick={() => setGames([...games, ""])}
                >
                  + Add another game
                </button>
              )}
            <label>
              Additional words (optional)
              <textarea
                name="Notes"
                maxLength={350}
                rows={2}
                placeholder="Game preferences or delivery notes"
              />
            </label>
          </>
        )}
        <button className="primary">Continue</button>
      </form>
      {step === 3 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setConsent(Object.fromEntries(new FormData(e.currentTarget)));
            setStep(4);
          }}
        >
          <p className="mb-4">
            {giveaway ? (
              <>
                You’re entering for <b>{displayPrize || prize}</b> in{" "}
              </>
            ) : (
              <>You’re joining the word challenge from </>
            )}
            <b>{country.name}</b>. You can check your details on the next screen
            before submitting.
          </p>
          <label className="flex gap-3 mb-4">
            <input required type="checkbox" />I live in {country.name} and want
            to participate.
          </label>
          {giveaway && (
            <label className="flex gap-3 my-3">
              <input type="checkbox" name="rules" required />
              <span>
                I agree to the{" "}
                <a
                  className="underline"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={giveaway.rules}
                >
                  giveaway rules and privacy terms
                </a>{" "}
                from {giveaway.organizer}.
              </span>
            </label>
          )}
          <label className="flex gap-3">
            <input required type="checkbox" name="consent" />I agree to send
            these details to the organizer’s private Telegram chat for{" "}
            {giveaway
              ? "eligibility review and delivery."
              : "participation review."}
          </label>
          <button className="primary">Review my details</button>
          <button
            className="w-full min-h-11 text-purple-800"
            type="button"
            onClick={() => setStep(2)}
          >
            Back to details
          </button>
        </form>
      )}
      {step === 4 && (
        <>
          <div className="flex items-center gap-3 rounded-xl bg-violet-50 p-4">
            <img
              src={"/flags/" + country.id + ".svg"}
              width="36"
              className="rounded-full shrink-0"
              alt=""
            />
            <div>
              <b>
                {!giveaway && "Wheel symbol · "}
                {displayPrize || prize}
              </b>
              <p>{country.name}</p>
            </div>
            <button
              className="ml-auto text-purple-800 min-h-11 text-sm"
              onClick={() => setStep(1)}
            >
              Change country
            </button>
          </div>
          <dl className="my-3 divide-y divide-violet-100">
            {[
              ["Player name", details.Player],
              ["Favorite game", details.Favorite],
              ...fields.map((k) => [k, details[k]]),
              ["Preferred color", details.Color],
              ["Games", gameList.join(", ")],
              ["Additional words", details.Notes],
            ].map(
              ([label, value]) =>
                value?.trim() && (
                  <div
                    key={label}
                    className="grid grid-cols-[38%_1fr] items-baseline gap-3 py-2"
                  >
                    <dt className="text-sm text-[#625674]">{label}</dt>
                    <dd className="whitespace-pre-wrap wrap-anywhere font-medium">
                      {value}
                    </dd>
                  </div>
                ),
            )}
          </dl>
          <p className="text-sm">
            Your request will go to the organizer for review.
          </p>
          <button className="primary" onClick={sendRequest}>
            Request approval
          </button>
          <button
            className="w-full min-h-11 text-purple-800"
            onClick={() => setStep(2)}
          >
            Edit details
          </button>
        </>
      )}
    </div>
  );
}

const states = {
  pending: [
    "Waiting for approval",
    "We’re checking your request.",
    LoaderCircle,
  ],
  accepted: [
    "Request accepted",
    "Your delivery request was approved. Complete both steps to qualify.",
    CheckCircle,
  ],
  unavailable: [
    "Reservation unavailable",
    "This spin has expired or was already claimed. Please return to the wheel.",
    Clock,
  ],
  limited: [
    "Please wait",
    "Please wait 15 seconds before submitting again.",
    Clock,
  ],
  declined: [
    "Request declined",
    "Please try again with the correct information.",
    XCircle,
  ],
  expired: [
    "Review timed out",
    "No decision arrived within 45 seconds.",
    Clock,
  ],
  error: [
    "Unable to confirm",
    "Check your location and details or try again later.",
    XCircle,
  ],
};
export function Status({ claim, finish, continuing }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, []);
  const elapsed = now - claim.start;
  const status =
    elapsed < 5000
      ? "pending"
      : claim.status !== "pending"
        ? claim.status
        : elapsed >= 45000
          ? "expired"
          : "pending";
  const [title, subtitle, Icon] = states[status];
  return (
    <div role="status" className="text-center py-5">
      <Icon
        size={48}
        className={
          "mx-auto mb-4 " +
          (status === "pending"
            ? "animate-spin text-purple-700"
            : status === "accepted"
              ? "text-green-700"
              : "text-rose-700")
        }
      />
      <h2>{title}</h2>
      <p>
        {claim.action === "join" && status === "accepted"
          ? "Your entry was approved."
          : subtitle}
      </p>
      <p className="my-4 text-sm break-all">Ticket #{claim.ticket}</p>
      {continuing && ["declined", "limited"].includes(status) ? (
        <p>
          Returning to your{" "}
          {claim.action === "join" ? "country selection" : "delivery form"}…
        </p>
      ) : continuing && status === "accepted" ? (
        <p>Opening your word challenge…</p>
      ) : status === "pending" ? (
        <progress
          max={45000}
          value={Math.max(0, elapsed)}
          className="accent-purple-700"
        />
      ) : (
        <button className="primary" onClick={finish}>
          Close
        </button>
      )}
    </div>
  );
}
export function ticket(payload) {
  return {
    ...payload,
    start: Date.now(),
    status: "pending",
    ticket: Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) =>
      b.toString(16).padStart(2, "0"),
    )
      .join("")
      .toUpperCase()
      .replace(/(.{8})/, "$1-"),
  };
}
