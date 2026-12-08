import { describe, expect, it } from 'vitest'
import { askState, canTick, checkTask, sortTasks, taskDoc, taskState } from './taskLogic'

const today = '2027-01-10'

describe('taskState', () => {
  it('sorts dates into overdue, due and later', () => {
    expect(taskState({ done: false, dueAt: '2027-01-09' }, today)).toBe('overdue')
    expect(taskState({ done: false, dueAt: '2027-01-10' }, today)).toBe('due')
    expect(taskState({ done: false, dueAt: '2027-01-12' }, today)).toBe('due')
    expect(taskState({ done: false, dueAt: '2027-01-13' }, today)).toBe('later')
    expect(taskState({ done: false }, today)).toBe('noDate')
    expect(taskState({ done: true, dueAt: '2027-01-01' }, today)).toBe('done')
  })
  it('puts overdue first and done last', () => {
    const list = sortTasks(
      [
        { title: 'c', done: true, dueAt: '2027-01-01' },
        { title: 'b', done: false },
        { title: 'a', done: false, dueAt: '2027-01-20' },
        { title: 'd', done: false, dueAt: '2027-01-02' },
      ],
      today,
    )
    expect(list.map((t) => t.title)).toEqual(['d', 'a', 'b', 'c'])
  })
})

describe('canTick', () => {
  it('follows the rules', () => {
    expect(canTick({ ownerUid: 'x' }, 'me', [], true, true)).toBe(true)
    expect(canTick({ ownerUid: 'me' }, 'me', [], false, true)).toBe(true)
    expect(canTick({ ownerTeam: 'Promo' }, 'me', ['Promo'], false, true)).toBe(true)
    expect(canTick({ ownerTeam: 'Promo' }, 'me', ['Production', 'Promo'], false, true)).toBe(true)
    expect(canTick({ ownerTeam: 'Promo' }, 'me', ['Production'], false, true)).toBe(false)
    expect(canTick({ ownerUid: 'me' }, 'me', [], false, false)).toBe(false)
  })
})

describe('askState', () => {
  it('flags late asks only while not asked', () => {
    expect(askState({ status: 'notAsked', askBy: '2027-01-09' }, today)).toBe('late')
    expect(askState({ status: 'notAsked', askBy: '2027-01-11' }, today)).toBe('soon')
    expect(askState({ status: 'asked', askBy: '2027-01-01' }, today)).toBe('ok')
  })
})

describe('task drafts', () => {
  it('needs a title, an owner and a size', () => {
    expect(checkTask({ title: '', ownerUid: '', ownerTeam: '', dueAt: '', size: '', segmentId: '' })).toHaveLength(3)
  })
  it('keeps one owner', () => {
    const d = taskDoc({ title: ' Posters ', ownerUid: 'u1', ownerTeam: 'Promo', dueAt: '', size: 'S', segmentId: '' })
    expect(d).toMatchObject({ title: 'Posters', ownerUid: null, ownerTeam: 'Promo', dueAt: null, segmentId: null })
  })
})
