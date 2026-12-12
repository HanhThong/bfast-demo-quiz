import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter'

/**
 * Copies each test's video and trace to evidence/<TC id>.webm / .zip, where BFAST's `tests.evidence`
 * glob (e2e/evidence/**\/{{id}}.*) files them with the run. The folder is emptied when a run begins, so
 * a run never carries the previous one's files — which is why tests.concurrency is 1.
 */
export default class EvidenceReporter implements Reporter {
  private readonly folder = path.join(import.meta.dirname, '..', 'evidence')

  onBegin(): void {
    rmSync(this.folder, { recursive: true, force: true })
    mkdirSync(this.folder, { recursive: true })
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const id = /^(TC-[\d.]+) /.exec(test.title)?.[1]
    if (!id) return
    for (const attachment of result.attachments) {
      if (!attachment.path) continue
      const extension = attachment.name === 'video' ? '.webm' : attachment.name === 'trace' ? '.zip' : undefined
      if (extension) copyFileSync(attachment.path, path.join(this.folder, `${id}${extension}`))
    }
  }
}
