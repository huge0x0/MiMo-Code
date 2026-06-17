import { BusEvent } from "@/bus/bus-event"
import { Bus } from "@/bus"
import { InstanceState } from "@/effect"
import { SessionID } from "./schema"
import { Effect, Layer, Context } from "effect"
import z from "zod"

export const CandidateToolCall = z.object({
  toolName: z.string(),
  input: z.record(z.string(), z.any()),
})
export type CandidateToolCall = z.infer<typeof CandidateToolCall>

export const CandidateStatus = z.object({
  index: z.number(),
  modelID: z.string(),
  providerID: z.string(),
  status: z.enum(["running", "completed", "failed"]),
  startedAt: z.number(),
  completedAt: z.number().optional(),
  reasoning: z.string().optional(),
  text: z.string().optional(),
  toolCalls: z.array(CandidateToolCall).optional(),
})
export type CandidateStatus = z.infer<typeof CandidateStatus>

export const StepStatus = z.object({
  sessionID: SessionID.zod,
  stepStartedAt: z.number(),
  candidates: z.array(CandidateStatus),
  judgeStatus: z.enum(["pending", "running", "completed"]),
  judgeCompletedAt: z.number().optional(),
  winnerIndex: z.number().optional(),
})
export type StepStatus = z.infer<typeof StepStatus>

export const Event = {
  StepUpdate: BusEvent.define("max-mode.step.update", StepStatus),
  StepComplete: BusEvent.define("max-mode.step.complete", z.object({ sessionID: SessionID.zod })),
}

export interface Interface {
  readonly get: (sessionID: SessionID) => Effect.Effect<StepStatus | undefined>
  readonly update: (status: StepStatus) => Effect.Effect<void>
  readonly complete: (sessionID: SessionID) => Effect.Effect<void>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/MaxModeStatus") {}

export const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const bus = yield* Bus.Service

    const state = yield* InstanceState.make(
      Effect.fn("MaxModeStatus.state")(() => Effect.succeed(new Map<SessionID, StepStatus>())),
    )

    const get = Effect.fn("MaxModeStatus.get")(function* (sessionID: SessionID) {
      const data = yield* InstanceState.get(state)
      return data.get(sessionID)
    })

    const update = Effect.fn("MaxModeStatus.update")(function* (status: StepStatus) {
      const data = yield* InstanceState.get(state)
      data.set(status.sessionID, status)
      yield* bus.publish(Event.StepUpdate, status)
    })

    const complete = Effect.fn("MaxModeStatus.complete")(function* (sessionID: SessionID) {
      const data = yield* InstanceState.get(state)
      data.delete(sessionID)
      yield* bus.publish(Event.StepComplete, { sessionID })
    })

    return Service.of({ get, update, complete })
  }),
)

export const defaultLayer = layer.pipe(Layer.provide(Bus.layer))

export * as MaxModeStatus from "./max-mode-status"
