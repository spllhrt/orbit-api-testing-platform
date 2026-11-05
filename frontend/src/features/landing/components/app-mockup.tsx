"use client";

import { useEffect, useState } from "react";

const requests = [
  {
    method: "GET",
    path: "/v1/planets",
    response: { data: [{ id: "earth", name: "Earth", type: "terrestrial" }], count: 1 },
    urlDelay: 48,
    responseDelay: 28,
    loadingDuration: 760,
    pauseDuration: 2100,
  },
  {
    method: "POST",
    path: "/v1/planets",
    response: { data: { id: "neptune", name: "Neptune", created: true } },
    urlDelay: 57,
    responseDelay: 31,
    loadingDuration: 940,
    pauseDuration: 2350,
  },
  {
    method: "PUT",
    path: "/v1/planets/earth",
    response: { data: { id: "earth", name: "Earth", updated: true } },
    urlDelay: 42,
    responseDelay: 25,
    loadingDuration: 680,
    pauseDuration: 1950,
  },
  {
    method: "PATCH",
    path: "/v1/planets/earth",
    response: { data: { id: "earth", name: "Earth", rings: true, updated: true } },
    urlDelay: 63,
    responseDelay: 34,
    loadingDuration: 1080,
    pauseDuration: 2500,
  },
  {
    method: "DELETE",
    path: "/v1/planets/earth",
    response: { data: { id: "earth", deleted: true } },
    urlDelay: 51,
    responseDelay: 27,
    loadingDuration: 820,
    pauseDuration: 2250,
  },
] as const;

type PreviewPhase = "typing-url" | "loading" | "typing-response" | "pause";

function usePrefersReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  return reducedMotion;
}

export function AppMockup() {
  const reducedMotion = usePrefersReducedMotion();
  const [requestIndex, setRequestIndex] = useState(0);
  const [phase, setPhase] = useState<PreviewPhase>("typing-url");
  const [typedUrlLength, setTypedUrlLength] = useState(0);
  const [typedResponseLength, setTypedResponseLength] = useState(0);
  const request = requests[requestIndex];
  const response = JSON.stringify(request.response, null, 2);
  const url = `api.example.dev${request.path}`;
  const displayedUrl = reducedMotion ? url : url.slice(0, typedUrlLength);
  const displayedResponse = reducedMotion ? response : response.slice(0, typedResponseLength);

  useEffect(() => {
    if (reducedMotion) return;

    let timer: ReturnType<typeof setTimeout>;

    if (phase === "typing-url") {
      if (typedUrlLength < url.length) {
        timer = setTimeout(() => setTypedUrlLength((length) => length + 1), request.urlDelay);
      } else {
        timer = setTimeout(() => setPhase("loading"), 180);
      }
    } else if (phase === "loading") {
      timer = setTimeout(() => setPhase("typing-response"), request.loadingDuration);
    } else if (phase === "typing-response") {
      if (typedResponseLength < response.length) {
        timer = setTimeout(() => setTypedResponseLength((length) => length + 1), request.responseDelay);
      } else {
        timer = setTimeout(() => setPhase("pause"), 220);
      }
    } else {
      timer = setTimeout(() => {
        setRequestIndex((index) => (index + 1) % requests.length);
        setTypedUrlLength(0);
        setTypedResponseLength(0);
        setPhase("typing-url");
      }, request.pauseDuration);
    }

    return () => clearTimeout(timer);
  }, [phase, request, reducedMotion, response.length, typedResponseLength, typedUrlLength, url.length]);

  const phaseLabel = reducedMotion
    ? "STATIC EXAMPLE"
    : phase === "loading"
      ? "SIMULATING RESPONSE"
      : phase === "typing-response" || phase === "pause"
        ? "EXAMPLE RESPONSE"
        : "SAMPLE PREVIEW";

  return (
    <div className="preview-window" aria-label="Illustrative Orbit workspace preview">
      <div className="preview-top">
        <div className="window-dots"><i /><i /><i /></div>
        <span>ORBIT / WORKSPACE</span>
        <span className="preview-tag">SAMPLE PREVIEW</span>
      </div>
      <div className="preview-request">
        <span className={`method method-${request.method.toLowerCase()}`}>{request.method}</span>
        <span className="preview-url">{displayedUrl}<span className={!reducedMotion && phase === "typing-url" ? "typing-caret" : ""} aria-hidden="true" /></span>
        <button disabled>Send</button>
      </div>
      <div className={`preview-progress ${phase === "loading" && !reducedMotion ? "is-loading" : ""}`} aria-hidden="true"><span /></div>
      <div className="preview-tabs"><span className="selected">Params</span><span>Headers</span><span>Body</span></div>
      <div className="preview-fields"><span>Key</span><span>Value</span><span>—</span><span>—</span></div>
      <div className="preview-response">
        <div><span>RESPONSE · {phaseLabel}</span><span>Example only · no request sent</span></div>
        <pre aria-live="off"><code>{displayedResponse}</code>{!reducedMotion && phase === "typing-response" && <span className="response-caret" aria-hidden="true">▍</span>}</pre>
      </div>
    </div>
  );
}
