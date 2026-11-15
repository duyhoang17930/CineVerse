// Requires the local Compose stack with rebuilt support/catalog services.
// Fixtures and commands run as the real runtime roles and roll back after each test.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'

const setup = `
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServicePool } from '@cineverse/database';
const pool = createServicePool(SERVICE, { environment: 'development' });
const connection = await pool.connect();
await connection.query('begin');
let savepoint = 0;
const stack = [];
let pending = Promise.resolve();
const run = (...args) => {
  const result = pending.then(() => connection.query(...args));
  pending = result.catch(() => {});
  return result;
};
const query = async (sql, values) => {
  if (sql.toLowerCase() === 'begin') {
    const name = 'regression_' + (++savepoint);
    stack.push(name);
    return run('savepoint ' + name);
  }
  if (sql.toLowerCase() === 'commit') return run('release savepoint ' + stack.pop());
  if (sql.toLowerCase() === 'rollback') {
    const name = stack.pop();
    await run('rollback to savepoint ' + name);
    return run('release savepoint ' + name);
  }
  return run(sql, values);
};
const db = { query, connect: async () => ({ query, release() {} }) };
try {
`
const cleanup = `
} finally {
  await connection.query('rollback');
  connection.release();
  await pool.end();
}
`

function runInService(service, body) {
  const result = execFileSync(
    'docker',
    ['compose', '-f', 'compose.backend.yml', 'exec', '-T', service, 'node', '--input-type=module'],
    {
      input: `const SERVICE = ${JSON.stringify(service)};\n${setup}${body}${cleanup}`,
      encoding: 'utf8',
      timeout: 30000,
    },
  )
  assert.match(result, /regression passed/)
}

test('support runtime saves append-only notes and preserves retry/conflict semantics', () => {
  runInService(
    'support',
    `
    const { submitSupportCase, addSupportCaseNote } = await import('./services/support/dist/repository.js');
    const actor = randomUUID();
    const fixture = await submitSupportCase(db, {
      consentVersion: 'regression:v1', retentionDays: 30, dataHashSecret: 'regression-secret',
    }, {
      name: 'Runtime regression', email: randomUUID() + '@example.test',
      message: 'Temporary rollback-only support fixture.',
    }, randomUUID());
    const privileges = await db.query("select has_table_privilege(current_user, 'support.staff_notes', 'UPDATE') as can_update");
    assert.equal(privileges.rows[0].can_update, false);
    const key = randomUUID();
    const add = (note, requestKey = key) => addSupportCaseNote(db, fixture.reference, actor, note, requestKey, 'regression-secret');
    assert.equal(await add('Regression note'), 'added');
    assert.equal(await add('Regression note'), 'replayed');
    await assert.rejects(add('Different content'), { status: 409, code: 'IDEMPOTENCY_KEY_REUSED' });
    assert.equal(await add('Second note', randomUUID()), 'added');
    const saved = await db.query('select note from support.staff_notes where case_id = $1 order by id', [fixture.reference]);
    assert.deepEqual(saved.rows.map(row => row.note), ['Regression note', 'Second note']);
    const audit = await db.query("select count(*)::int as count from support.case_audit where case_id = $1 and action = 'note_added'", [fixture.reference]);
    assert.equal(audit.rows[0].count, 2);
    console.log('support regression passed');
  `,
  )
})

test('catalog runtime approves/rejects/expires rights without direct media UPDATE access', () => {
  runInService(
    'catalog',
    `
    const repo = await import('./services/catalog/dist/repository.js');
    const actorId = randomUUID();
    const commandContext = () => ({ actorId, requestId: randomUUID(), idempotencyKey: randomUUID() });
    const privileges = await db.query("select has_table_privilege(current_user, 'catalog.media_assets', 'UPDATE') as can_update");
    assert.equal(privileges.rows[0].can_update, false);
    const movie = await repo.createStaffMovieDraft(db, { ...commandContext(), movie: {
      slug: 'regression-' + randomUUID(), locale: 'vi', title: 'Rollback-only regression',
      synopsis: 'Temporary media-rights regression fixture.', releaseDate: null,
      durationMinutes: 90, ageRating: null, score: null, scoreSource: null,
      releaseStatus: 'coming_soon', sourceOwner: 'QA', sourceReference: 'regression',
      genreSlugs: [], credits: [],
    }});
    async function asset(rightsEnd = null) {
      const assetId = randomUUID();
      await repo.createStaffMediaUploadGrant(db, { ...commandContext(), assetId,
        entityType: 'movie', entityId: movie.data.id,
        objectPath: 'drafts/movie/' + movie.data.id + '/' + assetId + '.png',
        mediaType: 'image/png', fileHash: 'a'.repeat(64), metadata: {
          variant: 'poster', altText: 'QA', rightsOwner: 'QA', licenseReference: 'regression',
          rightsStart: null, rightsEnd, expectedUpdatedAt: movie.data.updatedAt,
        },
      });
      return repo.registerStaffUploadedMedia(db, { actorId, requestId: randomUUID(), assetId,
        fileSize: 100, mediaType: 'image/png', width: 10, height: 10,
      });
    }
    const first = await asset();
    const approve = { ...commandContext(), assetId: first.id,
      command: { action: 'approve', expectedUpdatedAt: first.updatedAt, reasonCode: 'regression' } };
    const approved = await repo.reviewStaffMediaRights(db, approve);
    assert.equal(approved.data.rightsStatus, 'approved');
    assert.equal((await repo.reviewStaffMediaRights(db, approve)).replay, true);
    await assert.rejects(repo.reviewStaffMediaRights(db, { ...approve, ...commandContext(),
      command: { ...approve.command, action: 'reject' },
    }), { status: 409, code: 'MEDIA_RIGHTS_CONFLICT' });
    const second = await asset();
    const rejected = await repo.reviewStaffMediaRights(db, { ...commandContext(), assetId: second.id,
      command: { action: 'reject', expectedUpdatedAt: second.updatedAt, reasonCode: 'regression' },
    });
    assert.equal(rejected.data.rightsStatus, 'rejected');
    const third = await asset('2020-01-01T00:00:00Z');
    const expired = await repo.reviewStaffMediaRights(db, { ...commandContext(), assetId: third.id,
      command: { action: 'expire', expectedUpdatedAt: third.updatedAt, reasonCode: 'regression' },
    });
    assert.equal(expired.data.rightsStatus, 'expired');
    console.log('catalog regression passed');
  `,
  )
})
