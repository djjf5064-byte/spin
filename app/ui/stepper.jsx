"use client";

// Origin UI shadcn stepper, adapted for controlled horizontal steps.
// https://github.com/origin-space/originui (MIT, see origin-ui.LICENSE)
import { createContext, useContext } from "react";
import { CheckIcon } from "lucide-react";

const StepperContext = createContext(null);
const StepItemContext = createContext(null);

export function Stepper({ value, onValueChange, ...props }) {
  return (
    <StepperContext.Provider
      value={{ activeStep: value, setActiveStep: onValueChange }}
    >
      <div data-slot="stepper" role="list" className="flex w-full" {...props} />
    </StepperContext.Provider>
  );
}

export function StepperItem({ step, children }) {
  const { activeStep } = useContext(StepperContext);
  const state =
    step < activeStep
      ? "completed"
      : step === activeStep
        ? "active"
        : "inactive";
  return (
    <StepItemContext.Provider value={{ state, step }}>
      <div
        role="listitem"
        data-slot="stepper-item"
        data-state={state}
        aria-current={state === "active" ? "step" : undefined}
        className="group/step relative flex-1 text-center"
      >
        {children}
      </div>
    </StepItemContext.Provider>
  );
}

export function StepperTrigger(props) {
  const { setActiveStep } = useContext(StepperContext);
  const { step, state } = useContext(StepItemContext);
  return (
    <button
      data-slot="stepper-trigger"
      type="button"
      className="inline-flex flex-col items-center gap-1.5 rounded-md text-xs font-medium sm:text-sm enabled:hover:underline disabled:cursor-default"
      disabled={state !== "completed"}
      onClick={() => setActiveStep(step)}
      {...props}
    />
  );
}

export function StepperIndicator() {
  const { state, step } = useContext(StepItemContext);
  return (
    <span
      data-slot="stepper-indicator"
      data-state={state}
      aria-hidden="true"
      className="flex size-8 items-center justify-center rounded-full border border-[#bbb5ca] text-sm font-semibold data-[state=active]:bg-[#6615dc] data-[state=active]:border-transparent data-[state=active]:text-white data-[state=completed]:bg-violet-100 data-[state=completed]:border-transparent data-[state=completed]:text-violet-800"
    >
      {state === "completed" ? <CheckIcon size={17} strokeWidth={2.5} /> : step}
    </span>
  );
}

export function StepperSeparator() {
  return (
    <div
      data-slot="stepper-separator"
      className="absolute top-[15px] left-[calc(50%+21px)] h-0.5 w-[calc(100%-42px)] bg-[#ddd9e7] group-data-[state=completed]/step:bg-violet-500"
    />
  );
}
