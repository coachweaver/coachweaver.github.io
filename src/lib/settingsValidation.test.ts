import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from './settingsDefaults'
import {
  checkClub,
  checkVenueAddresses,
  checkEnergyRules,
  checkMilestoneOffsets,
  checkPepRallyClock,
  checkPhaseBoxes,
  checkPrinciples,
  checkReadiness,
  showMinutes,
} from './settingsValidation'

const rally = DEFAULT_SETTINGS.eventTypes.pepRally
const game = DEFAULT_SETTINGS.eventTypes.homeGame

describe('the defaults pass every check', () => {
  it('passes', () => {
    expect(checkPepRallyClock(rally.totalMin, rally.logisticsBlocks)).toEqual([])
    expect(checkMilestoneOffsets(rally.milestoneOffsets)).toEqual([])
    expect(checkMilestoneOffsets(game.milestoneOffsets)).toEqual([])
    expect(checkPhaseBoxes(game.phaseDefaultsBySport)).toEqual([])
    expect(checkReadiness(DEFAULT_SETTINGS.infoCapMin)).toEqual([])
    expect(checkEnergyRules(DEFAULT_SETTINGS.energyRules)).toEqual([])
    expect(checkPrinciples(DEFAULT_SETTINGS.coachingPrinciples)).toEqual([])
    expect(checkClub(DEFAULT_SETTINGS.schoolYearEnd, DEFAULT_SETTINGS.coachDailyCap)).toEqual([])
  })
  it('gives 27 show minutes', () => {
    expect(showMinutes(rally.totalMin, rally.logisticsBlocks)).toBe(27)
  })
})

describe('pep rally clock', () => {
  it('needs named blocks of 1 to 30 minutes', () => {
    expect(checkPepRallyClock(30, [{ name: '', min: 2 }])).toHaveLength(1)
    expect(checkPepRallyClock(30, [{ name: 'Seating', min: 0 }])).toHaveLength(1)
    expect(checkPepRallyClock(30, [{ name: 'Seating', min: 1.5 }])).toHaveLength(1)
  })
  it('needs at least 5 show minutes left', () => {
    expect(checkPepRallyClock(30, [{ name: 'Seating', min: 26 }])).toEqual([
      'Logistics leave less than 5 minutes of show time.',
    ])
  })
  it('needs a sensible total', () => {
    expect(checkPepRallyClock(5, rally.logisticsBlocks).length).toBeGreaterThan(0)
  })
})

describe('milestone offsets', () => {
  it('keeps milestones in order', () => {
    expect(checkMilestoneOffsets({ ...rally.milestoneOffsets, drafts: -21 })).toEqual([
      'Kickoff has to come before Drafts.',
    ])
  })
  it('keeps before-milestones before the event and the debrief after it', () => {
    expect(checkMilestoneOffsets({ ...rally.milestoneOffsets, lock: 0 }).length).toBeGreaterThan(0)
    expect(checkMilestoneOffsets({ ...rally.milestoneOffsets, debriefClose: 0 }).length).toBeGreaterThan(0)
  })
})

describe('phase boxes', () => {
  it('catches a duplicate sport and a bad box', () => {
    const bad = {
      Football: { Pregame: 10, Breaks: 2, Halftime: 15, Postgame: 5 },
      football: { Pregame: 10, Breaks: 2, Halftime: 99, Postgame: 5 },
    }
    expect(checkPhaseBoxes(bad)).toEqual(['football is listed twice.', 'football: Halftime must be 0 to 60 minutes.'])
  })
})

describe('other sections', () => {
  it('checks energy and info limits', () => {
    expect(checkEnergyRules({ openMin: 6, closeMin: 4, lowThreshold: 2 })).toHaveLength(1)
    expect(checkReadiness(0)).toHaveLength(1)
  })
  it('checks principles', () => {
    expect(checkPrinciples([])).toHaveLength(1)
    expect(checkPrinciples(['ok', ' '])).toHaveLength(1)
    expect(checkPrinciples(['x'.repeat(201)])).toHaveLength(1)
  })
  it('checks the club section', () => {
    expect(checkClub('2027-02-30x', 30)).toHaveLength(1)
    expect(checkClub('2027-05-28', -1)).toHaveLength(1)
  })
})

describe('gym addresses', () => {
  it('needs a name and an address for each gym, listed once', () => {
    expect(checkVenueAddresses([{ venue: 'Landrum', address: '18 Redland Rd, Landrum, SC' }])).toEqual([])
    expect(checkVenueAddresses([{ venue: 'Landrum', address: '' }])).toHaveLength(1)
    expect(checkVenueAddresses([{ venue: 'Landrum', address: 'a' }, { venue: 'landrum ', address: 'b' }])).toHaveLength(1)
  })
})
