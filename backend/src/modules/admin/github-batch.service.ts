import process from 'node:process'

interface GitBase {
  headSha: string
  treeSha: string
}

interface GitFileChange {
  path: string
  content: string
}

function getConfig(): {
  owner: string
  repo: string
  branch: string
  token: string
} {
  const owner = process.env.GITHUB_CONTENT_OWNER
  const repo = process.env.GITHUB_CONTENT_REPO
  const branch = process.env.GITHUB_CONTENT_BRANCH
  const token = process.env.GITHUB_CONTENT_TOKEN

  if (!owner || !repo || !branch || !token) {
    throw new Error('GitHub configuration is missing')
  }

  return { owner, repo, branch, token }
}

async function githubRequest<T>(
  method: string,
  endpoint: string,
  body?: unknown,
): Promise<T> {
  const config = getConfig()

  const url
    = `https://api.github.com/repos/`
      + `${encodeURIComponent(config.owner)}/`
      + `${encodeURIComponent(config.repo)}${
        endpoint}`

  const response = await fetch(url, {
    method,
    headers: {
      'Accept': 'application/vnd.github+json',
      'Authorization': `Bearer ${config.token}`,
      'X-GitHub-Api-Version': '2026-03-10',
      ...(body === undefined
        ? {}
        : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body) }),
  })

  if (!response.ok) {
    const message
      = response.status === 409 || response.status === 422
        ? 'GitHub conflict. Synchronize and retry.'
        : `GitHub API failed: ${response.status}`

    throw Object.assign(new Error(message), {
      statusCode:
        response.status === 409 || response.status === 422
          ? 409
          : 502,
    })
  }

  return response.json() as Promise<T>
}

function validateMarkdownPath(filePath: string): void {
  const segments = filePath.split('/')

  if (
    segments[0] !== 'articles'
    || segments.length < 5
    || !filePath.endsWith('.md')
    || segments.some(item =>
      // eslint-disable-next-line regexp/no-unused-capturing-group
      !/^[a-z0-9]+(?:-[a-z0-9]+)*(\.md)?$/.test(item),
    )
  ) {
    throw new Error('Invalid Markdown path')
  }
}

export async function getGitBase(): Promise<GitBase> {
  const branch = getConfig().branch

  const ref = await githubRequest<{
    object: { sha: string }
  }>(
    'GET',
    `/git/ref/heads/${branch.split('/').map(encodeURIComponent).join('/')}`,
  )

  const commit = await githubRequest<{
    tree: { sha: string }
  }>(
    'GET',
    `/git/commits/${ref.object.sha}`,
  )

  return {
    headSha: ref.object.sha,
    treeSha: commit.tree.sha,
  }
}

export async function commitMarkdownChanges(
  base: GitBase,
  changes: GitFileChange[],
): Promise<void> {
  if (changes.length === 0)
    return

  for (const change of changes) {
    validateMarkdownPath(change.path)
  }

  const tree = await githubRequest<{ sha: string }>(
    'POST',
    '/git/trees',
    {
      base_tree: base.treeSha,
      tree: changes.map(change => ({
        path: change.path,
        mode: '100644',
        type: 'blob',
        content: change.content,
      })),
    },
  )

  const commit = await githubRequest<{ sha: string }>(
    'POST',
    '/git/commits',
    {
      message: 'content: reorder articles',
      tree: tree.sha,
      parents: [base.headSha],
    },
  )

  const branch = getConfig().branch

  await githubRequest(
    'PATCH',
    `/git/refs/heads/${branch.split('/').map(encodeURIComponent).join('/')}`,
    {
      sha: commit.sha,
      force: false,
    },
  )
}
