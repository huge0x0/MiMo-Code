import { TextAttributes } from "@opentui/core"
import { useTheme } from "../context/theme"
import { useDialog } from "@tui/ui/dialog"
import { useSync, type MaxModeCandidateStatus } from "@tui/context/sync"
import { For, Show, createMemo, createSignal } from "solid-js"

function CandidateDetail(props: { candidate: MaxModeCandidateStatus }) {
  const { theme } = useTheme()
  const [expanded, setExpanded] = createSignal(false)

  const hasContent = () =>
    (props.candidate.text && props.candidate.text.length > 0) ||
    (props.candidate.reasoning && props.candidate.reasoning.length > 0) ||
    (props.candidate.toolCalls && props.candidate.toolCalls.length > 0)

  const truncate = (s: string, max: number) =>
    s.length > max ? s.slice(0, max) + "..." : s

  return (
    <box paddingLeft={2}>
      <text
        fg={theme.textMuted}
        onMouseUp={() => setExpanded(!expanded())}
      >
        {expanded() ? "▼" : "▶"} details
      </text>
      <Show when={expanded()}>
        <box paddingLeft={1} gap={0}>
          <Show when={props.candidate.reasoning && props.candidate.reasoning.length > 0}>
            <box gap={0}>
              <text fg={theme.textMuted} attributes={TextAttributes.BOLD}>
                Reasoning:
              </text>
              <text fg={theme.text} wrapMode="word">
                {truncate(props.candidate.reasoning!, 500)}
              </text>
            </box>
          </Show>

          <Show when={props.candidate.text && props.candidate.text.length > 0}>
            <box gap={0}>
              <text fg={theme.textMuted} attributes={TextAttributes.BOLD}>
                Text:
              </text>
              <text fg={theme.text} wrapMode="word">
                {truncate(props.candidate.text!, 500)}
              </text>
            </box>
          </Show>

          <Show when={props.candidate.toolCalls && props.candidate.toolCalls.length > 0}>
            <box gap={0}>
              <text fg={theme.textMuted} attributes={TextAttributes.BOLD}>
                Tool calls:
              </text>
              <For each={props.candidate.toolCalls}>
                {(tc) => (
                  <text fg={theme.text} wrapMode="word">
                    {"  "}{tc.toolName}({truncate(JSON.stringify(tc.input), 120)})
                  </text>
                )}
              </For>
            </box>
          </Show>
        </box>
      </Show>
    </box>
  )
}

export function DialogMaxMode() {
  const sync = useSync()
  const { theme } = useTheme()
  const dialog = useDialog()

  // Get the current max mode status (there should only be one active at a time)
  const maxModeStatus = createMemo(() => {
    const entries = Object.values(sync.data.max_mode_status)
    return entries.length > 0 ? entries[0] : undefined
  })

  const formatDuration = (start: number, end?: number) => {
    const duration = (end ?? Date.now()) - start
    if (duration < 1000) return `${duration}ms`
    return `${(duration / 1000).toFixed(1)}s`
  }

  const getStatusColor = (status: MaxModeCandidateStatus["status"]) => {
    switch (status) {
      case "running":
        return theme.warning
      case "completed":
        return theme.success
      case "failed":
        return theme.error
    }
  }

  const getStatusLabel = (status: MaxModeCandidateStatus["status"]) => {
    switch (status) {
      case "running":
        return "Running"
      case "completed":
        return "Completed"
      case "failed":
        return "Failed"
    }
  }

  const getJudgeStatusLabel = (status: "pending" | "running" | "completed") => {
    switch (status) {
      case "pending":
        return "Pending"
      case "running":
        return "Judging..."
      case "completed":
        return "Completed"
    }
  }

  return (
    <box paddingLeft={2} paddingRight={2} gap={1} paddingBottom={1}>
      <box flexDirection="row" justifyContent="space-between">
        <text fg={theme.text} attributes={TextAttributes.BOLD}>
          Max Mode Candidates
        </text>
        <text fg={theme.textMuted} onMouseUp={() => dialog.clear()}>
          esc
        </text>
      </box>

      <Show
        when={maxModeStatus()}
        fallback={<text fg={theme.textMuted}>No active max mode step</text>}
      >
        {(status) => (
          <box gap={1}>
            <text fg={theme.textMuted}>
              Step started {formatDuration(status().stepStartedAt)} ago
            </text>

            <box>
              <text fg={theme.text} attributes={TextAttributes.BOLD}>
                Candidates ({status().candidates.length})
              </text>
              <For each={status().candidates}>
                {(candidate) => (
                  <box gap={0}>
                    <box flexDirection="row" gap={1} paddingLeft={1}>
                      <text
                        flexShrink={0}
                        style={{ fg: getStatusColor(candidate.status) }}
                      >
                        •
                      </text>
                      <text fg={theme.text} wrapMode="word">
                        <b>#{candidate.index + 1}</b>{" "}
                        <span style={{ fg: theme.textMuted }}>
                          {candidate.providerID}/{candidate.modelID}
                        </span>{" "}
                        <span style={{ fg: getStatusColor(candidate.status) }}>
                          {getStatusLabel(candidate.status)}
                        </span>
                        {candidate.status !== "running" && (
                          <span style={{ fg: theme.textMuted }}>
                            {" "}
                            ({formatDuration(candidate.startedAt, candidate.completedAt)})
                          </span>
                        )}
                        {candidate.status === "running" && (
                          <span style={{ fg: theme.textMuted }}>
                            {" "}
                            ({formatDuration(candidate.startedAt)})
                          </span>
                        )}
                      </text>
                    </box>
                    <Show when={candidate.status !== "running"}>
                      <CandidateDetail candidate={candidate} />
                    </Show>
                  </box>
                )}
              </For>
            </box>

            <box>
              <text fg={theme.text} attributes={TextAttributes.BOLD}>
                Judge
              </text>
              <box flexDirection="row" gap={1} paddingLeft={1}>
                <text
                  flexShrink={0}
                  style={{
                    fg:
                      status().judgeStatus === "completed"
                        ? theme.success
                        : status().judgeStatus === "running"
                          ? theme.warning
                          : theme.textMuted,
                  }}
                >
                  •
                </text>
                <text fg={theme.text}>
                  {getJudgeStatusLabel(status().judgeStatus)}
                  {status().judgeCompletedAt && (
                    <span style={{ fg: theme.textMuted }}>
                      {" "}
                      ({formatDuration(status().stepStartedAt, status().judgeCompletedAt)})
                    </span>
                  )}
                </text>
              </box>
            </box>

            <Show when={status().winnerIndex !== undefined}>
              <box>
                <text fg={theme.text} attributes={TextAttributes.BOLD}>
                  Winner
                </text>
                <box flexDirection="row" gap={1} paddingLeft={1}>
                  <text fg={theme.success}>•</text>
                  <text fg={theme.text}>
                    Candidate #{(status().winnerIndex ?? 0) + 1}
                  </text>
                </box>
              </box>
            </Show>
          </box>
        )}
      </Show>
    </box>
  )
}
