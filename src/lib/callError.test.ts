import { expect, it } from 'vitest'
import { callError } from './callError'

it('keeps our sentences and replaces bare error codes', () => {
  expect(callError({ code: 'functions/unavailable', message: 'The coach didn’t answer. [503]' }, 'x')).toBe('The coach didn’t answer.')
  expect(callError({ code: 'functions/resource-exhausted', message: 'The coach is out of asks for today.' }, 'x')).toBe('The coach is out of asks for today.')
  expect(callError({ code: 'functions/internal', message: 'internal [0]' }, 'Try again.')).toBe('Try again.')
  expect(callError({ code: 'functions/unavailable', message: 'unavailable' }, 'Try again.')).toBe('Try again.')
  expect(callError({ message: 'That event isn’t here anymore.' }, 'x')).toBe('That event isn’t here anymore.')
  expect(callError(null, 'Try again.')).toBe('Try again.')
})
