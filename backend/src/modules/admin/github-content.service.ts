import { Buffer } from 'node:buffer'
import process from 'node:process'

interface GithubFile {
  sha: string
  content: string
}

export class GithubContentError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
  }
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
    throw new Error('GitHub content configuration is missing')
  }

  return { owner, repo, branch, token }
}

function getContentsUrl(path: string): string {
  const { owner, repo } = getConfig()

  const safePath = path
    .split('/')
    .map(encodeURIComponent)
    .join('/')

  return `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${safePath}`
}

function githubHeaders(): {
  'Accept': string
  'Authorization': string
  'X-GitHub-Api-Version': string
} {
  return {
    'Accept': 'application/vnd.github+json',
    'Authorization': `Bearer ${getConfig().token}`,
    'X-GitHub-Api-Version': '2026-03-10',
  }
}

export class GithubContentService {
  async getFile(
    path: string,
    ref = getConfig().branch,
  ): Promise<GithubFile | null> {
    const response = await fetch(
      `${getContentsUrl(path)}?ref=${encodeURIComponent(ref)}`,
      {
        headers: githubHeaders(),
      },
    )

    if (response.status === 404)
      return null

    if (!response.ok) {
      throw new GithubContentError(
        502,
        `GitHub read failed: ${response.status}`,
      )
    }

    const file = await response.json() as {
      sha: string
      encoding?: string
      content?: string
    }

    if (file.encoding !== 'base64' || !file.content) {
      throw new GithubContentError(
        502,
        'GitHub returned unsupported file content',
      )
    }

    return {
      sha: file.sha,
      content: Buffer.from(
        file.content.replace(/\s/g, ''),
        'base64',
      ).toString('utf8'),
    }
  }

  async saveFile(
    path: string,
    content: string,
    expectedSha?: string,
  ): Promise<string> {
    const existing = await this.getFile(path)

    if (!expectedSha && existing) {
      throw new GithubContentError(
        409,
        'File already exists',
      )
    }

    if (
      expectedSha
      && (!existing || existing.sha !== expectedSha)
    ) {
      throw new GithubContentError(
        409,
        'File was changed in GitHub. Reload before saving.',
      )
    }

    const response = await fetch(getContentsUrl(path), {
      method: 'PUT',
      headers: {
        ...githubHeaders(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: expectedSha
          ? `content: update ${path}`
          : `content: create ${path}`,
        branch: getConfig().branch,
        content: Buffer.from(content, 'utf8').toString('base64'),
        ...(expectedSha ? { sha: expectedSha } : {}),
      }),
    })

    if (!response.ok) {
      if (response.status === 409 || response.status === 422) {
        throw new GithubContentError(
          409,
          'GitHub update conflict or invalid file',
        )
      }

      throw new GithubContentError(
        502,
        `GitHub write failed: ${response.status}`,
      )
    }

    const saved = await response.json() as {
      content?: { sha: string }
    }

    if (!saved.content?.sha) {
      throw new GithubContentError(
        502,
        'GitHub did not return file SHA',
      )
    }

    return saved.content.sha
  }

  async deleteFile(
    filePath: string,
    expectedSha: string,
  ): Promise<void> {
    const config = getConfig()

    const response = await fetch(
      getContentsUrl(filePath),
      {
        method: 'DELETE',
        headers: {
          ...githubHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: `content: delete ${filePath}`,
          sha: expectedSha,
          branch: config.branch,
        }),
      },
    )

    if (response.status === 409 || response.status === 422) {
      throw new GithubContentError(
        409,
        'GitHub file changed. Reload and retry deletion.',
      )
    }

    if (!response.ok) {
      throw new GithubContentError(
        502,
        `GitHub delete failed: ${response.status}`,
      )
    }
  }
}

export const githubContentService
  = new GithubContentService()
