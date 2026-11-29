import { buttonStylesTask } from './tasks/button-styles.js'

// Static allowlist: adding a task means adding a reviewed file to this registry.
export const taskRegistry = {
  [buttonStylesTask.id]: buttonStylesTask,
} as const

export type PracticeTask = typeof buttonStylesTask
export type TaskId = keyof typeof taskRegistry

export function findTask(id: string): PracticeTask | null {
  return id === buttonStylesTask.id ? buttonStylesTask : null
}

// eslint-disable-next-line ts/explicit-function-return-type
export function publicTask(task: PracticeTask) {
  return {
    id: task.id,
    version: task.version,
    title: task.title,
    track: task.track,
    difficulty: task.difficulty,
    description: task.description,
    requirements: task.requirements,
    editableFile: task.editableFile,
    files: task.files,
  }
}
