import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { describe, expect, it } from 'vitest'

// GitHub Pages decides what a file is from its ending. A file with no ending is sent as a
// download, which is how the sign-in helper broke on Dec 8, 2026. These checks keep it fixed.
const PUBLIC = join(__dirname, '..', '..', 'public')

function allFiles(dir: string): string[] {
  return readdirSync(dir).filter((name) => !name.startsWith('.')).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? allFiles(path) : [path]
  })
}

describe('files served from public/', () => {
  it('every file has an ending, so none is sent as a download', () => {
    const bare = allFiles(PUBLIC).filter((f) => extname(f) === '')
    expect(bare).toEqual([])
  })

  it('the sign-in helper pages are folders with an index.html that load scripts by full path', () => {
    for (const page of ['handler', 'iframe']) {
      const file = join(PUBLIC, '__', 'auth', page, 'index.html')
      expect(existsSync(file)).toBe(true)
      for (const [, src] of readFileSync(file, 'utf8').matchAll(/src="([^"]+)"/g)) {
        expect(src.startsWith('/__/auth/')).toBe(true)
        expect(existsSync(join(PUBLIC, src))).toBe(true)
      }
    }
  })
})
