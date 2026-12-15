import { describe, expect, it } from 'vitest'
import { cleanDraft, DRAFT_SCHEMA } from '../../api/_lib/quoteDraft'

describe('Claude quote draft (api/_lib/quoteDraft)', () => {
  it('keeps only well-formed lines, rounds, and never goes negative', () => {
    const d = cleanDraft({
      scope: '  Redo the bathroom. ',
      sections: [
        { name: ' Bathroom ', lines: [
          { description: 'Toilet suite', kind: 'material', unit: 'each', quantity: 1, unit_cost: 2499.999, details: null },
          { description: '  ', kind: 'material', unit: 'each', quantity: 1, unit_cost: 5, details: null },
          { description: 'Install toilet', kind: 'labour', unit: 'hours' as never, quantity: -2, unit_cost: -100, details: ' ' },
        ] },
        { name: 'Empty', lines: [] },
      ],
      questions: [' Measure the floor ', ''],
    })
    expect(d.scope).toBe('Redo the bathroom.')
    expect(d.sections).toHaveLength(1)
    expect(d.sections[0].name).toBe('Bathroom')
    expect(d.sections[0].lines).toEqual([
      { description: 'Toilet suite', kind: 'material', unit: 'each', quantity: 1, unit_cost: 2500, details: null },
      { description: 'Install toilet', kind: 'labour', unit: 'each', quantity: 1, unit_cost: 0, details: null },
    ])
    expect(d.questions).toEqual(['Measure the floor'])
  })
  it('never offers hours or days as a unit (labour is a fixed price)', () => {
    const units = DRAFT_SCHEMA.properties.sections.items.properties.lines.items.properties.unit.enum
    expect(units).not.toContain('hours')
    expect(units).not.toContain('day')
  })
})
