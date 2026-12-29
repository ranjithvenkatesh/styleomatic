export interface Issue {
  number: number
  url: string
}

const shorten = (line: string, max: number) => {
  const letters = [...line]
  return letters.length > max ? `${letters.slice(0, max - 1).join('').trimEnd()}…` : line
}

/** Code blocks do not wrap on GitHub, so long lines are broken here. */
const wrap = (text: string) =>
  text.replace(/(?=[^\n]{101})(?:([^\n]{1,100})[ \t]+|([^\n]{100}))/g, (_, words, letters) => `${words ?? letters}\n`)

/**
 * The public issue. It takes only the message, so a name or an email address
 * cannot end up in it. The code block keeps GitHub from acting on what a
 * stranger wrote: no notified people, no links, no pictures.
 */
export function issueFor(message: string) {
  const longest = Math.max(2, ...[...message.matchAll(/`+/g)].map((run) => run[0].length))
  const fence = '`'.repeat(longest + 1)
  return {
    title: `Feedback: ${shorten(message.split('\n')[0]!, 60)}`,
    body: `Sent with the feedback form in the app.\n\n${fence}text\n${wrap(message)}\n${fence}\n`,
    labels: ['feedback'],
  }
}

export async function createIssue(message: string, repo: string, token: string): Promise<Issue> {
  const response = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'styleomatic-feedback',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify(issueFor(message)),
    signal: AbortSignal.timeout(10_000),
  })
  if (response.status !== 201) throw new Error(`GitHub answered ${response.status}`)
  const issue = (await response.json()) as { number: number; html_url: string }
  return { number: issue.number, url: issue.html_url }
}
