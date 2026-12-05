import { test } from 'node:test'
import assert from 'node:assert/strict'
import { useElements } from './helpers/elements.ts'

const elementsOf = useElements()

test('keeps only visible elements', async () => {
  const elements = await elementsOf(
    '<div id="a" style="width: 10px; height: 10px"></div>' +
      '<div style="width: 10px; height: 10px; display: none"></div>' +
      '<div style="width: 0; height: 10px"></div>',
  )
  // html, body and the first div.
  assert.equal(elements.length, 3)
})

test('reads the styles of each side and corner in order', async () => {
  const [, , box] = await elementsOf(
    '<div style="width: 10px; height: 10px; padding: 1px 2px 3px 4px; border-radius: 5px 6px 7px 8px"></div>',
  )
  assert.deepEqual(box.paddings, ['1px', '2px', '3px', '4px'])
  assert.deepEqual(box.radii, ['5px', '6px', '7px', '8px'])
})

test('reads the tag, the heading level and the font of each element', async () => {
  const elements = await elementsOf(
    '<h2 style="font: 700 20px/28px Georgia; letter-spacing: 1px"><span>Title</span></h2><p>  Hello  </p>',
  )
  const h2 = elements.find((el) => el.tag === 'h2')!
  const span = elements.find((el) => el.tag === 'span')!
  const p = elements.find((el) => el.tag === 'p')!
  assert.equal(h2.hasOwnText, false)
  assert.equal(span.heading, 2)
  assert.equal(span.textLength, 5)
  assert.deepEqual(
    [span.fontFamily, span.fontSize, span.fontWeight, span.lineHeight, span.letterSpacing],
    ['Georgia', '20px', '700', '28px', '1px'],
  )
  assert.equal(p.heading, null)
  assert.equal(p.textLength, 5)
  assert.equal(p.lineHeight, 'normal')
  assert.equal(p.code, false)
})

test('marks text inside pre and code', async () => {
  const elements = await elementsOf('<pre><span>let a = 1</span></pre><p>Use <code>npm</code> here</p>')
  assert.equal(elements.find((el) => el.tag === 'span')!.code, true)
  assert.equal(elements.find((el) => el.tag === 'code')!.code, true)
  assert.equal(elements.find((el) => el.tag === 'p')!.code, false)
})

test('each element points to its closest visible ancestor', async () => {
  const elements = await elementsOf(
    '<div style="width: 10px; height: 10px"><div style="display: contents"><span>x</span></div></div>',
  )
  const span = elements.find((el) => el.tag === 'span')!
  assert.equal(elements[0].parent, null)
  assert.equal(elements[span.parent!].tag, 'div')
  assert.equal(elements[span.parent!].parent, 1) // the body
})

test('reads a short selector and whether the element is inside a control', async () => {
  const elements = await elementsOf(
    '<a href="#" id="buy">Buy <span class="label big hover:x extra">now</span></a><p class="hover:x">text</p>',
  )
  const [a, span, p] = ['a', 'span', 'p'].map((tag) => elements.find((el) => el.tag === tag)!)
  assert.deepEqual([a.selector, a.interactive], ['a#buy', true])
  assert.deepEqual([span.selector, span.interactive], ['span.label.big', true])
  assert.deepEqual([p.selector, p.interactive], ['p', false])
})

test('reads gradients, SVG fill and stroke, ::before and ::after', async () => {
  const elements = await elementsOf(
    '<style>.icon::before { content: "→"; color: rgb(255, 0, 0) }</style>' +
      '<div style="width: 10px; height: 10px; background: linear-gradient(red, blue)"></div>' +
      '<svg width="10" height="10"><path d="M0 0h10v10z" fill="rgb(0, 128, 0)"/></svg>' +
      '<span class="icon">x</span>',
  )
  const div = elements.find((el) => el.tag === 'div')!
  const path = elements.find((el) => el.tag === 'path')!
  const span = elements.find((el) => el.tag === 'span')!
  assert.equal(div.backgroundImage, 'linear-gradient(rgb(255, 0, 0), rgb(0, 0, 255))')
  assert.equal(div.fill, '')
  assert.deepEqual([path.fill, path.stroke], ['rgb(0, 128, 0)', 'none'])
  assert.equal(span.pseudos.length, 1)
  assert.deepEqual(
    [span.pseudos[0].which, span.pseudos[0].hasText, span.pseudos[0].textLength, span.pseudos[0].color],
    ['before', true, 1, 'rgb(255, 0, 0)'],
  )
})
