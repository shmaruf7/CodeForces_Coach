export type Level = 'weak' | 'steady' | 'strong'

export interface TagRow {
  tag: string
  attempted: number
  solved: number
  successRate: number | null
  avgSolvedRating: number | null
  maxSolvedRating: number | null
  share: number | null
  weakness: number
  level: Level
}

export interface Problem {
  key: string
  contestId: number
  index: string
  name: string
  rating: number | null
  tags: string[]
  url: string | null
  solvedCount?: number
  reason?: string
  focusTag?: string
  attempted?: boolean
  /** Chance that someone with this rating solves it during a contest. */
  chance?: number | null
}

export type Goal = 'weak' | 'strong' | 'rank' | 'speed' | 'warmup'
export type Blocker = 'ideas' | 'bugs' | 'slow' | 'topics' | 'habit'

export interface CoachComment {
  tone: 'good' | 'warn' | 'bad' | 'plain'
  title: string
  body: string
  action?: { label: string; goal?: Goal; tag?: string; scroll?: string }
}

export interface Habits {
  solvesPerWeek: number
  hoursPerWeek: number
  activeWeeks: number
  contestsPerMonth: number
  known: boolean
}

export interface PlatformProfile {
  platform: string
  handle: string
  url: string
  rating: number | null
  maxRating: number | null
  badge: string | null
  contests: number
  contestsLast90: number
  solved: number | null
  comment: string
}

export interface RoadmapBlock {
  phase: string
  fromWeek: number
  toWeek: number
  topic: string
  low: number
  high: number
  topicProblems: number
  mixedProblems: number
  why: string
  tip: string
  problems: Problem[]
}

export interface Roadmap {
  demo: boolean
  handle: string
  createdAt: number
  goal: Goal
  months: number
  weeks: number
  rating: number | null
  rank: string
  target: number
  targetName: string
  habits: Habits
  problemsPerWeek: number
  paceSource: 'handle' | 'answer'
  odds: {
    chance: number
    contestsPerMonth: number
    byMonths: { months: number; chance: number }[]
    whatIf: { label: string; chance: number }[]
  } | null
  blocks: RoadmapBlock[]
  weekly: string[]
}

export interface RatingPoint {
  contest: string
  contestId: number
  rating: number
  delta: number
  time: number
}

export interface Report {
  demo: boolean
  generatedAt: number
  profile: {
    handle: string
    rating: number | null
    maxRating: number | null
    rank: string
    maxRank: string
    contests: number
  }
  stats: {
    solved: number
    attempted: number
    submissions: number
    solvedLast30: number
    solvedPrev30: number
  }
  band: { low: number; high: number; beginner: boolean }
  focus: string | null
  goal: Goal
  page: number
  recBand: { low: number; high: number }
  habits: Habits
  coach: { headline: string; comments: CoachComment[] }
  tags: TagRow[]
  recommendations: Problem[]
  upsolve: Problem[]
  ratingHistory: RatingPoint[]
  activity: { date: string; count: number }[]
  verdicts: { label: string; count: number }[]
}
