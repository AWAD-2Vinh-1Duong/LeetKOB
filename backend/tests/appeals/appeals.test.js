import assert from 'node:assert/strict';
import { createApp } from '../../src/app.js';
import { createWorkerContainer } from '../../src/container.js';
import { InMemoryLabRepository } from '../../src/modules/labs/repository/labs.repository.memory.js';
import { InMemorySubmissionRepository } from '../../src/modules/submissions/repository/submissions.repository.memory.js';
import { InMemorySubmissionEventsRepository } from '../../src/modules/submissions/repository/submission-events.repository.memory.js';
import { InMemoryJudgeJobsRepository } from '../../src/modules/grading/repository/judge-jobs.repository.memory.js';
import {
  appealsSuite,
  CONSTRAINTS,
  DEADLINE,
  SECRET,
} from './appeals-suite.js';

appealsSuite('appeals (in memory)', async (now) => {
  const labRepository = new InMemoryLabRepository({
    labs: [
      {
        id: 'lab-a',
        classId: 'class-a',
        deadline: DEADLINE,
        title: 'Merge sort',
        statement: 'Sort it.',
        tests: [],
        constraints: CONSTRAINTS,
      },
    ],
    enrollments: [
      { studentId: 's-1', classId: 'class-a' },
      { studentId: 's-2', classId: 'class-a' },
    ],
    staff: [
      { userId: 'ta-a', classId: 'class-a' },
      { userId: 'ta-b', classId: 'class-b' },
    ],
  });
  const submissionRepository = new InMemorySubmissionRepository();
  const submissionEvents = new InMemorySubmissionEventsRepository();
  const judgeJobsRepository = new InMemoryJudgeJobsRepository({
    submissionRepository,
    labRepository,
  });
  return {
    app: createApp({
      jwtSecret: SECRET,
      now,
      labRepository,
      submissionRepository,
      judgeJobsRepository,
      submissionEvents,
    }),
    judge: async (evaluation) => {
      const { worker } = createWorkerContainer({
        judgeJobsRepository,
        now,
        evaluator: async () => evaluation,
      });
      assert.equal((await worker.runOnce())?.outcome, 'completed');
    },
    changed: () => submissionEvents.emit(),
  };
});
