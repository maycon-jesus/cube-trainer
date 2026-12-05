const TOKEN = /\((-?\d+),\s*(-?\d+)\)|\//g

type Token = { slice: true } | { slice: false, top: number, bottom: number }

/**
 * Inverts a Square-1 scramble: the steps are reversed, each `/` stays a `/`
 * (a slice undoes itself) and each `(x,y)` turn becomes `(-x,-y)`.
 * `(x,y)/ (a,b)/` therefore becomes `/ (-a,-b)/ (-x,-y)`.
 */
export function invertScramble(scramble: string): string {
  const tokens: Token[] = []
  for (const match of scramble.matchAll(TOKEN)) {
    tokens.push(match[0] === '/'
      ? { slice: true }
      : { slice: false, top: -Number(match[1]) || 0, bottom: -Number(match[2]) || 0 })
  }
  tokens.reverse()

  const parts: string[] = []
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!
    if (token.slice) {
      parts.push('/')
      continue
    }
    const turn = `(${token.top},${token.bottom})`
    if (tokens[i + 1]?.slice) {
      parts.push(turn + '/')
      i++
    } else {
      parts.push(turn)
    }
  }

  return parts.join(' ')
}
