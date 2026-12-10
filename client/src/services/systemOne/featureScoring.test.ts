vi.mock("../../config", () => ({ getConfig: vi.fn() }))
vi.mock("../../lib", () => ({ log: { debug: vi.fn() } }))
vi.mock("./systemOneService", () => ({ askSystemOne: vi.fn() }))

import type { Mock } from "vitest"
import { getConfig } from "../../config"
import { readSystemOneFeature, scoreSystemOneCandidates } from "./featureScoring"
import { askSystemOne } from "./systemOneService"
import type { SystemOneRequest } from "./types"

const ask = askSystemOne as unknown as Mock
const getSetting = vi.fn()
const token = {
  isCancellationRequested: false,
  onCancellationRequested: vi.fn(() => ({ dispose: vi.fn() }))
}

function settings(features: unknown, cutoffs?: unknown) {
  getSetting.mockImplementation((key: string) =>
    key === "systemOne.features" ? features : key === "systemOne.cutoffs" ? cutoffs : undefined
  )
}

function answer(request: SystemOneRequest, score: number | ((id: string) => number) = 0.8) {
  return {
    status: "success" as const,
    response: {
      model: "test-model",
      answers: Object.fromEntries(
        Object.keys(request.questions).map(id => [
          id,
          { type: "noul" as const, noul: typeof score === "number" ? score : score(id) }
        ])
      ),
      usage: { inputTokens: 1, outputTokens: 1 }
    }
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  ask.mockReset()
  getSetting.mockReset()
  ;(getConfig as Mock).mockReturnValue({ get: getSetting })
  token.isCancellationRequested = false
})

describe("readSystemOneFeature", () => {
  it.each([undefined, {}, { search: "Off" }, { search: "other" }, { findUsages: "jev" }])(
    "returns undefined for the search feature when features is %j",
    features => {
      settings(features)
      expect(readSystemOneFeature("search")).toBeUndefined()
    }
  )

  it("reads the engine and cutoff of each feature independently", () => {
    settings(
      { search: "jev", findUsages: "laya", searchSource: "Off" },
      { search: 0.3, findUsages: 0.8, searchSource: 0.9 }
    )
    expect(readSystemOneFeature("search")).toEqual({ engine: "jev", cutoff: 0.3 })
    expect(readSystemOneFeature("findUsages")).toEqual({ engine: "laya", cutoff: 0.8 })
    expect(readSystemOneFeature("searchSource")).toBeUndefined()
  })

  it.each([undefined, {}, { searchSource: 5 }, { searchSource: -1 }, { searchSource: "high" }])(
    "uses 0.5 when the cutoffs are %j",
    cutoffs => {
      settings({ searchSource: "jev" }, cutoffs)
      expect(readSystemOneFeature("searchSource")).toEqual({ engine: "jev", cutoff: 0.5 })
    }
  )
})

describe("scoreSystemOneCandidates", () => {
  const candidates = Array.from({ length: 25 }, (_, index) => `item${index}`)
  const options = {
    feature: "search" as const,
    engine: "jev" as const,
    state: { intent: "Find it" },
    candidates,
    batchSize: 10,
    timeoutMs: 1000,
    token: token as any,
    question: (candidate: string) => ({
      type: "noul" as const,
      instructions: { question: "Is it?", candidate }
    }),
    label: (candidate: string) => candidate
  }

  it("asks in batches with the shared state and returns scores aligned with the candidates", async () => {
    ask.mockImplementation(async (_engine, request) =>
      answer(request, id => Number(id.split("_")[1]) / 10)
    )
    const scores = await scoreSystemOneCandidates(options)

    expect(ask.mock.calls.map(([, request]) => Object.keys(request.questions).length)).toEqual([
      10, 10, 5
    ])
    expect(ask.mock.calls[0][0]).toBe("jev")
    expect(ask.mock.calls[0][1].state).toEqual({ intent: "Find it" })
    expect(ask.mock.calls[2][1].questions.candidate_4.instructions.candidate).toBe("item24")
    expect(scores).toHaveLength(25)
    expect(scores?.slice(8, 12)).toEqual([0.8, 0.9, 0, 0.1])
  })

  it("makes no request for no candidates or a cancelled token", async () => {
    expect(await scoreSystemOneCandidates({ ...options, candidates: [] })).toBeUndefined()
    token.isCancellationRequested = true
    expect(await scoreSystemOneCandidates(options)).toBeUndefined()
    expect(ask).not.toHaveBeenCalled()
  })

  it.each(["unavailable", "throw", "truncated", "dropped", "missing", "out of range", "NaN"])(
    "returns undefined when a later batch is %s",
    async failure => {
      ask.mockImplementationOnce(async (_engine, request) => answer(request))
      ask.mockImplementationOnce(async (_engine, request) => {
        if (failure === "throw") throw new Error("offline")
        if (failure === "unavailable")
          return { status: "unavailable", reason: "not-configured", message: "offline" }
        const result = answer(request)
        if (failure === "truncated")
          return {
            ...result,
            response: { ...result.response, usage: { ...result.response.usage, truncated: true } }
          }
        if (failure === "dropped")
          return {
            ...result,
            response: {
              ...result.response,
              usage: { ...result.response.usage, stateTokensDropped: 3 }
            }
          }
        if (failure === "missing")
          return { ...result, response: { ...result.response, answers: {} } }
        return answer(request, failure === "NaN" ? Number.NaN : 1.5)
      })
      expect(await scoreSystemOneCandidates(options)).toBeUndefined()
      expect(ask).toHaveBeenCalledTimes(2)
    }
  )
})
