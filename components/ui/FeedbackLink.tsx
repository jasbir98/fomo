"use client";

import { useRouter } from "next/navigation";
import { Icon } from "./Icon";

export type FeedbackLinkProps = {
  className?: string;
  /** "chip" (default) is the tonal button; "text" is a bare inline link-style button for a sentence. */
  variant?: "chip" | "text";
};

/**
 * Feedback entry point — a tonal chip/button that either displays a PostHog survey
 * (if NEXT_PUBLIC_POSTHOG_FEEDBACK_SURVEY_ID is set and the visitor accepted analytics cookies)
 * or navigates to /tip?type=feedback.
 */
export function FeedbackLink({ className = "", variant = "chip" }: FeedbackLinkProps) {
  const router = useRouter();

  function handleClick() {
    const surveyId = process.env.NEXT_PUBLIC_POSTHOG_FEEDBACK_SURVEY_ID;
    // Surveys only run once the visitor has tapped "OK" on the cookie bar —
    // they're disabled in cookieless mode (instrumentation-client.ts).
    const surveysOn = typeof window !== "undefined" && window.posthog?.get_explicit_consent_status?.() === "granted";
    if (surveyId && surveysOn && window.posthog?.displaySurvey) {
      window.posthog.displaySurvey(surveyId);
    } else {
      router.push("/tip?type=feedback");
    }
  }

  if (variant === "text") {
    return (
      <button type="button" onClick={handleClick} className={`font-semibold text-primary underline-offset-2 hover:underline ${className}`}>
        Feedback
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-4 min-h-[36px] text-label-md font-medium whitespace-nowrap transition-colors bg-surface-container text-on-surface-variant border border-transparent hover:bg-surface-container-high ${className}`}
    >
      <Icon name="chat" size={18} />
      Feedback
    </button>
  );
}

export default FeedbackLink;
