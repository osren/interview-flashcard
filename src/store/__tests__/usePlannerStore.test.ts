import { beforeEach, describe, expect, it } from 'vitest';
import { usePlannerStore } from '../usePlannerStore';

// persist 的 hydrate 是异步的，先让它跑完再断言，避免存储读回覆盖测试写入
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const WEEK = '2026-12-07';
const DAY = '2026-12-07';

function addTestTask(title: string, target = 1, unit = '项'): string {
  usePlannerStore.getState().addTask({
    weekStart: WEEK,
    dateKey: DAY,
    title,
    target,
    unit,
  });
  const tasks = usePlannerStore.getState().tasks;
  return tasks[tasks.length - 1].id;
}

beforeEach(async () => {
  await settle();
  usePlannerStore.setState({ tasks: [], deletedTaskIds: {} });
});

describe('usePlannerStore.updateTask', () => {
  it('改标题、计划量、单位都落到同一条任务上，并刷新 updatedAt', () => {
    const id = addTestTask('复习面经', 1, '项');

    usePlannerStore.getState().updateTask(id, { title: ' 复习面经 · 手写题 ', target: 5, unit: '题' });

    const task = usePlannerStore.getState().tasks.find((item) => item.id === id);
    expect(task?.title).toBe('复习面经 · 手写题');
    expect(task?.target).toBe(5);
    expect(task?.unit).toBe('题');
    expect(task?.updatedAt).toBeGreaterThan(task?.createdAt ?? 0);
  });

  it('标题清空时不改，避免把任务改成空壳', () => {
    const id = addTestTask('复习面经');
    usePlannerStore.getState().updateTask(id, { title: '   ' });
    expect(usePlannerStore.getState().tasks[0].title).toBe('复习面经');
  });

  it('计划量调到低于已完成量时，已完成量跟着夹紧，不会出现 8/3', () => {
    const id = addTestTask('刷题', 10, '题');
    usePlannerStore.getState().bumpTask(id, 8);
    usePlannerStore.getState().updateTask(id, { target: 3 });

    const task = usePlannerStore.getState().tasks.find((item) => item.id === id);
    expect(task?.target).toBe(3);
    expect(task?.manualDone).toBe(3);
  });

  it('自动统计任务也可以改计划量', () => {
    usePlannerStore.getState().addTask({
      weekStart: WEEK,
      dateKey: DAY,
      title: '刷题',
      target: 10,
      unit: '题',
      autoSource: 'quiz',
    });
    const id = usePlannerStore.getState().tasks[0].id;

    usePlannerStore.getState().updateTask(id, { target: 20 });
    expect(usePlannerStore.getState().tasks[0].target).toBe(20);
    expect(usePlannerStore.getState().tasks[0].autoSource).toBe('quiz');
  });
});

describe('usePlannerStore.removeTask', () => {
  it('删除时留一条删除台账，供多端合并压住复活', () => {
    const id = addTestTask('整理面经');
    usePlannerStore.getState().removeTask(id);

    const state = usePlannerStore.getState();
    expect(state.tasks).toHaveLength(0);
    expect(typeof state.deletedTaskIds[id]).toBe('number');
  });
});