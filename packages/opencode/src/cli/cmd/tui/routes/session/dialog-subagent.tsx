import { DialogSelect } from "@tui/ui/dialog-select"
import { useRoute } from "@tui/context/route"
import { useSync } from "@tui/context/sync"
import { createMemo } from "solid-js"

export function DialogSubagent(props: { sessionID: string; currentTurnOnly?: boolean }) {
  const route = useRoute()
  const sync = useSync()

  const currentTurnCutoff = createMemo(() => {
    if (!props.currentTurnOnly) return 0
    const mainMsgs = sync.data.message[props.sessionID]?.["main"] ?? []
    const lastUser = mainMsgs.findLast((m) => m.role === "user")
    return lastUser?.time.created ?? 0
  })

  const actors = createMemo(() =>
    (sync.data.actor[props.sessionID] ?? [])
      .filter((a) => a.mode === "subagent" || a.mode === "peer")
      .filter((a) => !props.currentTurnOnly || a.time_created >= currentTurnCutoff())
      .toSorted((a, b) => a.time_created - b.time_created),
  )

  const options = createMemo(() => {
    const list = actors()
    if (list.length === 0) {
      return [
        {
          title: "(no subagents in this session)",
          value: "empty",
          description: "spawn one via the actor tool",
          onSelect: (dialog: { clear: () => void }) => dialog.clear(),
        },
      ]
    }
    return list.map((a) => ({
      title: `${a.actor_id}  ${a.agent}  ${a.status}`,
      value: a.actor_id,
      description: a.description,
      onSelect: (dialog: { clear: () => void }) => {
        if (a.mode === "subagent") {
          if (route.data.type === "session") {
            route.navigate({ ...route.data, agentID: a.actor_id })
          }
        } else {
          // peer mode: navigate to the actor's own session, viewing its own slice
          route.navigate({ type: "session", sessionID: a.session_id, agentID: a.actor_id })
        }
        dialog.clear()
      },
    }))
  })

  return <DialogSelect title={props.currentTurnOnly ? "Current Turn Subagents" : "Subagents"} options={options()} />
}
