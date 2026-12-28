import assert from 'node:assert/strict';
import test from 'node:test';
import Typed from '../src/typed.js';

function setup(t, options = {}) {
  const jobs = new Map();
  let id = 0;
  t.mock.method(globalThis, 'setTimeout', (callback) => {
    jobs.set(++id, callback);
    return id;
  });
  t.mock.method(globalThis, 'clearTimeout', (timer) => jobs.delete(timer));
  const step = () => {
    assert.equal(jobs.size, 1);
    const [[key, callback]] = jobs;
    jobs.delete(key);
    callback();
  };
  const el = { tagName: 'SPAN', textContent: '' };
  const completed = [];
  const typed = new Typed(el, {
    strings: ['abc', 'xyz'],
    showCursor: false,
    autoInsertCss: false,
    contentType: 'text',
    onComplete: () => completed.push(el.textContent),
    ...options,
  });
  return { typed, el, completed, jobs, step };
}

test('rapid stop/start keeps one timer through typing and backspacing', (t) => {
  const { typed, jobs, step, completed } = setup(t);
  for (let n = 0; n < 100 && jobs.size; n++) {
    typed.stop();
    typed.start();
    typed.stop();
    typed.start();
    step();
  }
  assert.equal(jobs.size, 0);
  assert.deepEqual(completed, ['xyz']);
});

test('a character delay expiring while stopped resumes only once', (t) => {
  const { typed, el, jobs, step, completed } = setup(t, { strings: ['a^500b'] });
  step(); // start delay
  step(); // typing delay
  step(); // first character
  step(); // schedules the inline pause
  typed.stop();
  step();
  assert.equal(el.textContent, 'a');
  assert.equal(jobs.size, 0);
  typed.start();
  typed.start();
  for (let n = 0; n < 10 && jobs.size; n++) step();
  assert.deepEqual(completed, ['ab']);
});

test('destroy discards work held during a pause', (t) => {
  const { typed, jobs, step } = setup(t);
  typed.stop();
  step();
  typed.destroy();
  typed.start();
  assert.equal(jobs.size, 0);
});
