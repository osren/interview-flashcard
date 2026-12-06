import { beforeEach, describe, expect, it } from 'vitest';
import type { CampusJobData } from '@/types/campus-job';
import { useCampusJobStore } from '../useCampusJobStore';

// persist 的 hydrate 是异步的，先让它跑完再断言，避免存储读回覆盖测试写入
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function makeJob(id: string): CampusJobData {
  return {
    id,
    source: 'builtin',
    basic: { position: '后端开发', company: `公司-${id}`, location: '广州' },
    details: { job_url: null, company_logo: null, salaryMin: null, salaryMax: null },
    extended: {
      graduation_year: '2027',
      recruitment_batch: '校招',
      employment_type: '校招',
      job_category: 'other',
      jd_responsibilities: [],
      jd_requirements: [],
      jd_summary: '',
      requirements_summary: '',
      tech_stack: [],
      education: '',
      major: '',
    },
    match: {
      qualified: true,
      category: 'other',
      batch_type: '校招',
      confidence: 0.8,
      reason: '',
    },
    tier: 'A',
  };
}

beforeEach(async () => {
  useCampusJobStore.setState({
    catalogJobs: [],
    customJobs: [],
    hiddenJobIds: [],
    jobProgress: {},
    knownJobIds: [],
    newJobIds: [],
  });
  await settle();
});

describe('campus 岗位新增检测', () => {
  it('首次建立基线：存量岗位不计入新增', () => {
    const a = makeJob('a');
    const b = makeJob('b');
    useCampusJobStore.getState().setCatalogJobs([a, b], 'local');

    const state = useCampusJobStore.getState();
    expect(state.newJobIds).toEqual([]);
    expect(state.knownJobIds).toEqual(['a', 'b']);
  });

  it('基线之后出现的新岗位计入 newJobIds', () => {
    const a = makeJob('a');
    useCampusJobStore.getState().setCatalogJobs([a], 'local');

    const c = makeJob('c');
    useCampusJobStore.getState().setCatalogJobs([a, c], 'local');

    const state = useCampusJobStore.getState();
    expect(state.newJobIds).toEqual(['c']);
    expect(state.knownJobIds).toContain('c');
  });

  it('markNewJobsSeen 清空新增标记', () => {
    const a = makeJob('a');
    useCampusJobStore.getState().setCatalogJobs([a], 'local');
    const c = makeJob('c');
    useCampusJobStore.getState().setCatalogJobs([a, c], 'local');

    useCampusJobStore.getState().markNewJobsSeen();
    expect(useCampusJobStore.getState().newJobIds).toEqual([]);
  });

  it('getNewJobs 返回新增岗位对象', () => {
    const a = makeJob('a');
    useCampusJobStore.getState().setCatalogJobs([a], 'local');
    const c = makeJob('c');
    useCampusJobStore.getState().setCatalogJobs([a, c], 'local');

    expect(useCampusJobStore.getState().getNewJobs().map((j) => j.id)).toEqual(['c']);
  });

  it('已下架的岗位从 newJobIds 剔除', () => {
    const a = makeJob('a');
    useCampusJobStore.getState().setCatalogJobs([a], 'local');
    const c = makeJob('c');
    useCampusJobStore.getState().setCatalogJobs([a, c], 'local');

    useCampusJobStore.getState().setCatalogJobs([a], 'local');
    expect(useCampusJobStore.getState().newJobIds).toEqual([]);
  });
});
