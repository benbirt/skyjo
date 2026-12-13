// Cookieless usage analytics with PostHog. posthog.js is imported only when a
// visit may be counted.

import { mayCount } from "./analytics_events.js";

// Public project token: it can only send events. The project is shared with
// benbirt.io, eavesbard.com, flip7.benbirt.io and tlog.benbirt.io, told apart
// by host.
const PROJECT_TOKEN = "phc_CsD5BihrYmNJRWUcFcugc5npamyPnW8666Y4bVGeYYDw";

function allowed() {
  return mayCount({
    hostname: location.hostname,
    webdriver: navigator.webdriver,
    doNotTrack: navigator.doNotTrack,
    globalPrivacyControl: navigator.globalPrivacyControl,
  });
}

function start(posthog) {
  posthog.init(PROJECT_TOKEN, {
    api_host: "https://eu.i.posthog.com",
    // Stores nothing in the browser; requires "Cookieless server hash mode" in
    // the PostHog project.
    cookieless_mode: "always",
    person_profiles: "never",
    // Nothing automatic; $pageview is sent explicitly below.
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    rageclick: false,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    capture_performance: false,
    capture_exceptions: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_product_tours: true,
    disable_conversations: true,
    disable_web_experiments: true,
    advanced_disable_flags: true,
    disable_external_dependency_loading: true,
    mask_personal_data_properties: true,
  });
}

let client;
let loading;
const queue = [];

function send({ name, ...properties }) {
  client.capture(name, properties);
}

function load() {
  loading ??= import("./posthog.js")
    .then(({ default: posthog }) => {
      start(posthog);
      client = posthog;
      for (const event of queue.splice(0)) send(event);
    })
    .catch(() => undefined); // Blocked or offline: count nothing.
}

// event: { name, ...properties } (see analytics_events.js).
export function countEvent(event) {
  if (!allowed()) return;
  if (client) send(event);
  else {
    queue.push(event);
    load();
  }
}

// Wait for load so fetching posthog.js never delays the page.
const pageview = () => countEvent({ name: "$pageview" });
if (document.readyState === "complete") pageview();
else window.addEventListener("load", pageview, { once: true });
