function setupState(resource, isConfigured) {
  if (resource.loading || resource.refreshing) return "checking";
  if (resource.error || resource.data == null) return "unavailable";
  const configured = isConfigured(resource.data);
  if (configured == null) return "unavailable";
  return configured ? "ready" : "missing";
}

export function getSetupChecks({ mfaEnabled, clusters, slack, voice }) {
  const checks = [{
    label: "Account security",
    description: "Enable multi-factor authentication for your account.",
    to: "/security/mfa",
    state: mfaEnabled == null ? "unavailable" : mfaEnabled ? "ready" : "missing",
  }];

  if (clusters) checks.push({
    label: "Cluster onboarding",
    description: "Connect your first cluster to start monitoring.",
    to: "/clusters/onboarding",
    state: setupState(clusters, (items) => Array.isArray(items) ? items.length > 0 : null),
  });

  if (slack) checks.push({
    label: "Slack notifications",
    description: "Enable Slack and connect a default incident channel.",
    to: "/integrations",
    state: setupState(slack, (status) => typeof status.slackEnabled === "boolean"
      ? status.slackEnabled && status.botTokenConfigured && Boolean(status.slackIncidentChannelId)
      : null),
  });

  if (voice) checks.push({
    label: "Calling Agent",
    description: "Review the voice agent and outbound number configuration.",
    to: "/voice-agent",
    state: setupState(voice, (status) => status.stale === false ? status.configured : null),
  });

  return checks;
}
